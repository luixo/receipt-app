import { keys } from "remeda";

import { getReceiptItemSubunits } from "~app/utils/receipt";
import { partSchemaDecimal } from "~app/utils/validation";
import type { PeerId, ReceiptId, ReceiptItemId } from "~db/ids";
import { rotate } from "~utils/array";
import { getIndexByString } from "~utils/hash";

type ReceiptItem = {
	id: ReceiptItemId;
	quantity: number;
	price: number;
	consumers: {
		peerId: PeerId;
		part: number;
	}[];
	payers: {
		peerId: PeerId;
		part: number;
	}[];
};
type ReceiptParticipant = {
	createdAt: Temporal.ZonedDateTime;
	peerId: PeerId;
};

const getSortPeersByReceipt = (
	receiptId: ReceiptId,
	participants: ReceiptParticipant[],
) => {
	const mappedParticipants = rotate(
		participants.toSorted((participantA, participantB) => {
			const createdDelta = Temporal.ZonedDateTime.compare(
				participantA.createdAt,
				participantB.createdAt,
			);
			const peerIdComparison = participantA.peerId.localeCompare(
				participantB.peerId,
			);
			return createdDelta || peerIdComparison;
		}),
		getIndexByString(receiptId),
	);
	return (peerA: PeerId, peerB: PeerId) => {
		const participantAIndex = mappedParticipants.findIndex(
			(participant) => participant.peerId === peerA,
		);
		const participantBIndex = mappedParticipants.findIndex(
			(participant) => participant.peerId === peerB,
		);
		if (participantAIndex === -1 || participantBIndex === -1) {
			throw new Error(
				`Expected to have participants matched in sorting by receipt`,
			);
		}
		return participantAIndex - participantBIndex;
	};
};

type Split = {
	sum: bigint;
	shares: ReceiptItem["consumers"];
};

type Fraction = { numerator: bigint; denominator: bigint };

type Group = { sum: bigint; peers: Set<PeerId> };

// Splits are connected when they share a peer, including through another split.
const getGroups = (splits: Split[]) => {
	const byPeer = new Map<PeerId, Group>();
	for (const { sum, shares } of splits) {
		// An unused receipt-wide payment must not connect item payers.
		if (sum === 0n) {
			continue;
		}
		let group: Group = { sum, peers: new Set() };
		for (const { peerId } of shares) {
			let other = byPeer.get(peerId);
			if (!other) {
				group.peers.add(peerId);
				byPeer.set(peerId, group);
				continue;
			}
			if (other === group) {
				continue;
			}
			// Only reassign peers from the smaller group.
			if (other.peers.size > group.peers.size) {
				[group, other] = [other, group];
			}
			group.sum += other.sum;
			for (const peer of other.peers) {
				group.peers.add(peer);
				byPeer.set(peer, group);
			}
		}
	}
	return new Set(byPeer.values());
};

const addFraction = (previous: Fraction | undefined, next: Fraction) => {
	if (!previous) {
		return next;
	}
	// Use the least common denominator so repeated splits don't grow the fraction.
	let a = previous.denominator;
	let b = next.denominator;
	while (b !== 0n) {
		[a, b] = [b, a % b];
	}
	const multiplier = next.denominator / a;
	return {
		numerator:
			previous.numerator * multiplier +
			next.numerator * (previous.denominator / a),
		denominator: previous.denominator * multiplier,
	};
};

const getDistribution = (
	splits: Split[],
	sortPeers: (peerA: PeerId, peerB: PeerId) => number,
) => {
	const totals: Record<PeerId, bigint> = {};
	const shortages: Record<PeerId, Fraction> = {};
	const calculations = splits.map(({ sum, shares }) => {
		const parts = shares.map(({ peerId, part }) => ({
			peerId,
			weight: BigInt(Math.round(part * 10 ** partSchemaDecimal)),
		}));
		const denominator = parts.reduce((acc, { weight }) => acc + weight, 0n);
		const flooredByPeers: Record<PeerId, bigint> = {};
		const shortagesByPeers: Record<PeerId, number> = {};
		for (const { peerId, weight } of parts) {
			const weighted = sum * weight;
			const floor = weighted / denominator;
			const numerator = weighted % denominator;
			flooredByPeers[peerId] = floor;
			totals[peerId] = (totals[peerId] ?? 0n) + floor;
			if (numerator !== 0n) {
				shortages[peerId] = addFraction(shortages[peerId], {
					numerator,
					denominator,
				});
				// Only the item breakdown needs a display value.
				shortagesByPeers[peerId] = Number(numerator) / Number(denominator);
			}
		}
		return { flooredByPeers, shortagesByPeers };
	});

	const leftovers: Record<PeerId, bigint> = {};
	for (const { peers, sum } of getGroups(splits)) {
		let remaining = sum;
		const remainders = [];
		for (const peerId of peers) {
			remaining -= totals[peerId] ?? 0n;
			const shortage = shortages[peerId];
			if (!shortage) {
				continue;
			}
			const { numerator, denominator } = shortage;
			const whole = numerator / denominator;
			remaining -= whole;
			leftovers[peerId] = whole;
			totals[peerId] = (totals[peerId] ?? 0n) + whole;
			const remainder = numerator % denominator;
			if (remainder !== 0n) {
				remainders.push({ peerId, numerator: remainder, denominator });
			}
		}
		const ordered = remainders.toSorted((a, b) => {
			const delta = b.numerator * a.denominator - a.numerator * b.denominator;
			return delta === 0n ? sortPeers(a.peerId, b.peerId) : delta > 0n ? 1 : -1;
		});
		if (remaining < 0n || remaining > ordered.length) {
			throw new Error("Distributed shares differ from the group total");
		}
		for (const { peerId } of ordered.slice(0, Number(remaining))) {
			leftovers[peerId] = (leftovers[peerId] ?? 0n) + 1n;
			totals[peerId] = (totals[peerId] ?? 0n) + 1n;
		}
	}
	return { calculations, totals, leftovers };
};

/*
	How does distributing sums work?
	Calculation consist of three phases:
	- calculate floored sums, participant shortages and leftovers
	- reimbursed shortages with some of leftovers
	- distribute lucky leftovers

	E.g.:
	- receipt has 3 items - 40.01$, 4.01$ and 4$ (I1, I2 and I3)
	- 3 participants (P1, P2 and P3) share 4$ and 4.01$ items equally, 40.01$ has P1 10/12, the rest have 1/12
	
	First, we calculate floored sums, participant shortage and leftovers for every item.
	For I1 those would be:
	- floored sums: P1 3334, P2 333, P3 333
	- participant shortage: P1 0.1(6), P2 0.41(6), P3 0.41(6)
	- leftover: 4001 - 3334 - 333 - 333 = 1
	For I2 those would be:
	- floored sums: 133 each participant
	- participant shortage: 0.(6) each participant
	- leftover: 401 - 133 - 133 - 133 = 2
	For I3 those would be:
	- floored sums: 133 each participant
	- participant shortage: 0.(3) each participant
	- leftover: 400 - 133 - 133 - 133 = 1

	Slice by participants:
	P1:
	- floored sum is 3334 + 133 + 133 = 3600
	- shortage is 0.1(6) + 0.(6) + 0.(3) = 1.1(6)
	P2 and P3:
	- floored sum is 333 + 133 + 133 = 599
	- shortage is 0.41(6) + 0.(6) + 0.(3) = 1.41(6)

	Total leftover is 1 + 2 + 1 = 4

	Second, we reimburse shortages - the integer ones - for each participant.
	Every participant gets 1 as reimburse, and is left with non-reimbursed shortage:
	P1: 0.1(6)
	P2 and P3: 0.41(6)

	Total leftover is now 1.

	Third, we order participants by non-reimbursed shortage:
	(1st place) P2 and P3
	(2nd place) P1

	Fourth, we roll the dice* to figure out who will recieve the leftovers first:
	(1st) P2 (wins in dice roll)
	(2nd) P3
	(3rd) P1

	* Die orders participants by creation date, if equal - by peer id,
	then rotate the array of participants based on receipt id (statistically random)

	Finally, we give one cent to each participant with index less than amount of leftover (which is 1)

	Final slice by participant:
	P1: total 3601 (36.01$)
	- floored sum is 3600
	- reimbursed shortage is 1
	- lucky leftover gave 0
	P2: total 601 (6.01$)
	- floored sum is 599
	- reimbursed shortage is 1
	- lucky leftover gave 1
	P3: total 600 (6.00$)
	- floored sum is 599
	- reimbursed shortage is 1
	- lucky leftover gave 0
*/
export const getParticipantSums = (
	receiptId: ReceiptId,
	ownerPeerId: PeerId,
	items: ReceiptItem[],
	participants: ReceiptParticipant[],
	payers: ReceiptItem["consumers"],
	fromUnitToSubunit: (input: number) => number,
	fromSubunitToUnit: (input: number) => number,
) => {
	const sortPeersByReceipt = getSortPeersByReceipt(receiptId, participants);
	const consumption: (Split & { itemId: ReceiptItemId })[] = [];
	const payments: (Split & { itemId: ReceiptItemId })[] = [];
	const common = {
		sum: 0n,
		shares: payers.length === 0 ? [{ peerId: ownerPeerId, part: 1 }] : payers,
	};
	const subunits = fromUnitToSubunit(1);
	for (const item of items) {
		const sum = getReceiptItemSubunits(item, subunits);
		if (item.consumers.length !== 0) {
			consumption.push({ itemId: item.id, sum, shares: item.consumers });
		}
		if (item.payers.length === 0) {
			common.sum += sum;
		} else {
			payments.push({ itemId: item.id, sum, shares: item.payers });
		}
	}
	const debts = getDistribution(consumption, sortPeersByReceipt);
	const participantIds = new Set(participants.map(({ peerId }) => peerId));
	if (keys(debts.totals).some((peerId) => !participantIds.has(peerId))) {
		throw new Error("Expected every consumer to be a receipt participant");
	}
	// Pool fractional payments from item overrides and the receipt-wide split.
	// Different payer and consumer groups can break equal-share ties differently.
	const paid = getDistribution([...payments, common], sortPeersByReceipt);
	const commonPayment = paid.calculations.at(-1);
	const toUnit = (amount = 0n) => fromSubunitToUnit(Number(amount));

	return participants.map(({ peerId }) => {
		const flooredDebts = consumption
			.map(({ itemId }, index) => ({
				itemId,
				sum: debts.calculations[index]?.flooredByPeers[peerId] ?? 0n,
				shortage: debts.calculations[index]?.shortagesByPeers[peerId] ?? 0,
			}))
			.filter(({ sum, shortage }) => sum !== 0n || shortage !== 0);
		const totalPayment = paid.totals[peerId] ?? 0n;
		const totalDebt = debts.totals[peerId] ?? 0n;
		return {
			peerId,
			payment: {
				total: toUnit(totalPayment),
				common: toUnit(commonPayment?.flooredByPeers[peerId]),
				leftover: toUnit(paid.leftovers[peerId]),
				items: payments.flatMap(({ itemId }, index) => {
					const sum = paid.calculations[index]?.flooredByPeers[peerId];
					return sum === undefined ? [] : [{ itemId, sum: toUnit(sum) }];
				}),
			},
			debt: {
				total: toUnit(totalDebt),
				items: flooredDebts.map((item) => ({
					...item,
					sum: toUnit(item.sum),
				})),
				leftover: toUnit(debts.leftovers[peerId]),
			},
			balance: toUnit(totalDebt - totalPayment),
		};
	});
};
