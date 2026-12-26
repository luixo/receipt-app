import { describe, expect, test } from "vitest";

import { getParticipantSums } from "./receipt-item";

const createdAt = Temporal.ZonedDateTime.from("2020-01-01T00:00Z[UTC]");
const participants = ["A", "B", "C"].map((peerId) => ({ peerId, createdAt }));
// The first receipt starts the tie-break at A; the second starts at B.
const receiptId = "00000000-0000-4000-8000-000000000000";
const rotatedId = "00000000-0000-4000-8000-000000000001";

const share = (peerId: string, part = 1) => ({ peerId, part });
const equal = [share("A"), share("B")];
const item = (
	price: bigint,
	consumers = equal,
	payers: typeof equal = [],
	quantity = 1,
) => ({ price, quantity, consumers, payers });
const sums = (
	items: ReturnType<typeof item>[],
	payers: typeof equal = [],
	id = receiptId,
	peers = participants,
) =>
	getParticipantSums(
		id,
		"A",
		items.map((line, index) => ({ ...line, id: String(index) })),
		peers,
		payers,
	);

describe("Receipt participant sums", () => {
	test("empty receipts return zeroes, including for the owner", () => {
		expect(sums([], [], receiptId, [])).toStrictEqual([]);
		expect(sums([])).toStrictEqual(
			participants.map(({ peerId }) => ({
				peerId,
				debt: { total: 0n, items: [], leftover: 0n },
				payment: { total: 0n, common: 0n, items: [], leftover: 0n },
				balance: 0n,
			})),
		);
	});

	test("the owner pays by default, and item payers override receipt payers", () => {
		const lines = [item(1200n, [share("B")]), item(400n, equal, [share("C")])];
		expect(sums(lines).map(({ balance }) => balance)).toStrictEqual([
			-1000n,
			1400n,
			-400n,
		]);
		const result = sums(lines, [share("A"), share("B", 2)]);
		expect(result.map(({ balance }) => balance)).toStrictEqual([
			-200n,
			600n,
			-400n,
		]);
		expect(result.map(({ payment }) => payment.common)).toStrictEqual([
			400n,
			800n,
			0n,
		]);
		expect(result[2]?.payment.items).toStrictEqual([
			{ itemId: "1", sum: 400n },
		]);
		expect(result[2]?.debt.items).toStrictEqual([]);
	});

	test("unassigned items count toward payments only", () => {
		const result = sums(
			[item(400n, []), item(1000n, [share("B")])],
			[share("B")],
		);
		expect(result[1]).toMatchObject({
			debt: { total: 1000n, items: [{ itemId: "1", sum: 1000n }] },
			payment: { total: 1400n },
			balance: -400n,
		});
	});

	test("the documented example reimburses whole cents before breaking ties", () => {
		const all = [...equal, share("C")];
		const result = sums([
			item(4001n, [share("A", 10), share("B"), share("C")]),
			item(401n, all),
			item(400n, all),
		]);
		expect(result.map(({ debt }) => debt.total)).toStrictEqual([
			3601n,
			601n,
			600n,
		]);
		expect(result.map(({ debt }) => debt.leftover)).toStrictEqual([1n, 2n, 1n]);
		expect(result.map(({ balance }) => balance)).toStrictEqual([
			-1201n,
			601n,
			600n,
		]);
	});

	test("ties follow receipt rotation and creation time regardless of input order", () => {
		const lines = [item(1n, equal.toReversed())];
		expect(
			sums(lines, [], rotatedId).map(({ debt }) => debt.total),
		).toStrictEqual([0n, 1n, 0n]);
		const reversed = participants.toReversed();
		expect(
			sums(lines, [], receiptId, reversed).map(({ debt }) => debt.total),
		).toStrictEqual([0n, 0n, 1n]);
		const earlier = {
			peerId: "B",
			createdAt: createdAt.subtract({ seconds: 1 }),
		};
		expect(
			sums(lines, [], receiptId, [{ peerId: "A", createdAt }, earlier])[1]?.debt
				.total,
		).toBe(1n);
	});

	test("repeated item payments share the same rounding as consumption", () => {
		const line = item(101n, equal, equal);
		const result = sums([line, line]);
		expect(result.map(({ balance }) => balance)).toStrictEqual([0n, 0n, 0n]);
		for (const peer of result.slice(0, 2)) {
			expect(peer.debt.items.map((entry) => entry.hasShortage)).toStrictEqual([
				true,
				true,
			]);
			expect(peer.payment).toStrictEqual({
				total: 101n,
				common: 0n,
				items: [
					{ itemId: "0", sum: 50n },
					{ itemId: "1", sum: 50n },
				],
				leftover: 1n,
			});
		}
	});

	test("common and item-level half-cents are pooled", () => {
		const result = sums([item(101n), item(101n, equal, equal)], equal);
		expect(result.map(({ balance }) => balance)).toStrictEqual([0n, 0n, 0n]);
		expect(result[1]?.payment).toStrictEqual({
			total: 101n,
			common: 50n,
			items: [{ itemId: "1", sum: 50n }],
			leftover: 1n,
		});
	});

	test("disjoint pairs each keep their own cent on both sides of the receipt", () => {
		const peers = [...participants, { peerId: "D", createdAt }];
		const other = [share("C"), share("D")];
		const lines = [item(101n, equal, equal), item(101n, other, other)];
		// The unused receipt-wide payers must not join the two item splits.
		const result = sums(lines, [share("A"), share("C")], receiptId, peers);
		const expected = [51n, 50n, 51n, 50n];
		expect(result.map(({ debt }) => debt.total)).toStrictEqual(expected);
		expect(result.map(({ payment }) => payment.total)).toStrictEqual(expected);
		expect(result.map(({ balance }) => balance)).toStrictEqual([
			0n,
			0n,
			0n,
			0n,
		]);
		expect(result[2]?.payment.items).toStrictEqual([{ itemId: "1", sum: 50n }]);
	});

	test("consumers and payers form separate groups even with unequal remainders", () => {
		const peers = [
			...participants,
			{ peerId: "D", createdAt },
			{ peerId: "E", createdAt },
		];
		const lines = [
			item(
				1n,
				[share("A", 3), share("B", 2)],
				[share("B"), share("C"), share("D")],
			),
			item(1n, [share("C"), share("D"), share("E")]),
		];
		const result = sums(
			lines,
			[share("A", 2), share("E", 3)],
			receiptId,
			peers,
		);
		expect(result.map(({ debt }) => debt.total)).toStrictEqual([
			1n,
			0n,
			0n,
			1n,
			0n,
		]);
		expect(result.map(({ payment }) => payment.total)).toStrictEqual([
			0n,
			0n,
			0n,
			1n,
			1n,
		]);
		expect(result.map(({ balance }) => balance)).toStrictEqual([
			1n,
			0n,
			0n,
			0n,
			-1n,
		]);
	});

	test("a later shared split joins two groups and pools earlier fractions", () => {
		const peers = [...participants, { peerId: "D", createdAt }];
		const other = [share("C"), share("D")];
		const bridge = [share("B"), share("C")];
		const lines = [
			item(1n, equal, equal),
			item(1n, other, other),
			item(1n, bridge),
		];
		for (const order of [lines, lines.toReversed()]) {
			const result = sums(order, bridge, receiptId, peers);
			expect(result.map(({ debt }) => debt.total)).toStrictEqual([
				1n,
				1n,
				1n,
				0n,
			]);
			expect(result.map(({ payment }) => payment.leftover)).toStrictEqual([
				1n,
				1n,
				1n,
				0n,
			]);
			expect(result.map(({ balance }) => balance)).toStrictEqual([
				0n,
				0n,
				0n,
				0n,
			]);
		}
	});

	test("equivalent five-decimal payment and consumer weights cancel", () => {
		const result = sums(
			[item(1002n, [share("A", 3), share("B")])],
			[share("A", 0.00003), share("B", 0.00001)],
		);
		expect(result.map(({ debt }) => debt.total)).toStrictEqual([
			752n,
			250n,
			0n,
		]);
		expect(result.map(({ balance }) => balance)).toStrictEqual([0n, 0n, 0n]);
	});

	test("exact halves and whole shares survive a 7:3 split", () => {
		const shares = [share("A", 7), share("B", 3)];
		expect(
			sums([item(45n, shares)]).map(({ debt }) => debt.total),
		).toStrictEqual([32n, 13n, 0n]);
		expect(sums([item(90n, shares)])[0]?.debt).toStrictEqual({
			total: 63n,
			items: [{ itemId: "0", sum: 63n, hasShortage: false }],
			leftover: 0n,
		});
	});

	test("different denominators preserve exact ties across items", () => {
		const lines = [
			item(1n, [share("A"), share("B", 2)]),
			item(1n, [share("A"), share("B", 5)]),
		];
		for (const order of [lines, lines.toReversed()]) {
			expect(sums(order).map(({ debt }) => debt.total)).toStrictEqual([
				1n,
				1n,
				0n,
			]);
		}
	});

	test("the largest fractional share wins even when the receipt favors another peer", () => {
		const shares = [share("A"), share("B", 2), share("C", 4)];
		const result = sums([item(1n, shares), item(2n, equal)], [share("B")]);
		expect(result.map(({ debt }) => debt.total)).toStrictEqual([1n, 1n, 1n]);
		expect(result.map(({ balance }) => balance)).toStrictEqual([1n, -2n, 1n]);
	});

	test("a receipt-wide 1:5 split cancels the same ratio across lines", () => {
		const shares = [share("A"), share("B", 5)];
		const result = sums([item(100n, shares), item(101n, shares)], shares);
		expect(result.map(({ balance }) => balance)).toStrictEqual([0n, 0n, 0n]);
	});

	test("rounds fractional quantities per line before splitting", () => {
		const line = item(201n, equal, [], 0.5);
		const result = sums([line, line, item(50_000n, [share("C")], [], 0.00001)]);
		expect(result.map(({ debt }) => debt.total)).toStrictEqual([
			101n,
			101n,
			1n,
		]);
		expect(result[0]?.payment.total).toBe(203n);
	});

	test("large totals retain the single remaining cent", () => {
		const result = sums([item(7_000_000_000_000_000n, [...equal, share("C")])]);
		expect(result.map(({ debt }) => debt.total)).toStrictEqual([
			2_333_333_333_333_334n,
			2_333_333_333_333_333n,
			2_333_333_333_333_333n,
		]);
	});

	test("rejects a consumer missing from the receipt", () => {
		expect(() => sums([item(1000n, [share("missing")])])).toThrow(/consumer/);
	});
});
