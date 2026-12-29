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
	price: number,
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
		(value) => Math.round(value * 100),
		(value) => value / 100,
	);

describe("Receipt participant sums", () => {
	test("empty receipts return zeroes, including for the owner", () => {
		expect(sums([], [], receiptId, [])).toStrictEqual([]);
		expect(sums([])).toStrictEqual(
			participants.map(({ peerId }) => ({
				peerId,
				debt: { total: 0, items: [], leftover: 0 },
				payment: { total: 0, common: 0, items: [], leftover: 0 },
				balance: 0,
			})),
		);
	});

	test("the owner pays by default, and item payers override receipt payers", () => {
		const lines = [item(12, [share("B")]), item(4, equal, [share("C")])];
		expect(sums(lines).map(({ balance }) => balance)).toStrictEqual([
			-10, 14, -4,
		]);
		const result = sums(lines, [share("A"), share("B", 2)]);
		expect(result.map(({ balance }) => balance)).toStrictEqual([-2, 6, -4]);
		expect(result.map(({ payment }) => payment.common)).toStrictEqual([
			4, 8, 0,
		]);
		expect(result[2]?.payment.items).toStrictEqual([{ itemId: "1", sum: 4 }]);
		expect(result[2]?.debt.items).toStrictEqual([]);
	});

	test("unassigned items count toward payments only", () => {
		const result = sums([item(4, []), item(10, [share("B")])], [share("B")]);
		expect(result[1]).toMatchObject({
			debt: { total: 10, items: [{ itemId: "1", sum: 10 }] },
			payment: { total: 14 },
			balance: -4,
		});
	});

	test("the documented example reimburses whole cents before breaking ties", () => {
		const all = [...equal, share("C")];
		const result = sums([
			item(40.01, [share("A", 10), share("B"), share("C")]),
			item(4.01, all),
			item(4, all),
		]);
		expect(result.map(({ debt }) => debt.total)).toStrictEqual([
			36.01, 6.01, 6,
		]);
		expect(result.map(({ debt }) => debt.leftover)).toStrictEqual([
			0.01, 0.02, 0.01,
		]);
		expect(result.map(({ balance }) => balance)).toStrictEqual([
			-12.01, 6.01, 6,
		]);
	});

	test("ties follow receipt rotation and creation time regardless of input order", () => {
		const lines = [item(0.01, equal.toReversed())];
		expect(
			sums(lines, [], rotatedId).map(({ debt }) => debt.total),
		).toStrictEqual([0, 0.01, 0]);
		const reversed = participants.toReversed();
		expect(
			sums(lines, [], receiptId, reversed).map(({ debt }) => debt.total),
		).toStrictEqual([0, 0, 0.01]);
		const earlier = {
			peerId: "B",
			createdAt: createdAt.subtract({ seconds: 1 }),
		};
		expect(
			sums(lines, [], receiptId, [{ peerId: "A", createdAt }, earlier])[1]?.debt
				.total,
		).toBe(0.01);
	});

	test("repeated item payments share the same rounding as consumption", () => {
		const line = item(1.01, equal, equal);
		const result = sums([line, line]);
		expect(result.map(({ balance }) => balance)).toStrictEqual([0, 0, 0]);
		for (const peer of result.slice(0, 2)) {
			expect(peer.debt.items.map((entry) => entry.hasShortage)).toStrictEqual([
				true,
				true,
			]);
			expect(peer.payment).toStrictEqual({
				total: 1.01,
				common: 0,
				items: [
					{ itemId: "0", sum: 0.5 },
					{ itemId: "1", sum: 0.5 },
				],
				leftover: 0.01,
			});
		}
	});

	test("common and item-level half-cents are pooled", () => {
		const result = sums([item(1.01), item(1.01, equal, equal)], equal);
		expect(result.map(({ balance }) => balance)).toStrictEqual([0, 0, 0]);
		expect(result[1]?.payment).toStrictEqual({
			total: 1.01,
			common: 0.5,
			items: [{ itemId: "1", sum: 0.5 }],
			leftover: 0.01,
		});
	});

	test("disjoint pairs each keep their own cent on both sides of the receipt", () => {
		const peers = [...participants, { peerId: "D", createdAt }];
		const other = [share("C"), share("D")];
		const lines = [item(1.01, equal, equal), item(1.01, other, other)];
		// The unused receipt-wide payers must not join the two item splits.
		const result = sums(lines, [share("A"), share("C")], receiptId, peers);
		const expected = [0.51, 0.5, 0.51, 0.5];
		expect(result.map(({ debt }) => debt.total)).toStrictEqual(expected);
		expect(result.map(({ payment }) => payment.total)).toStrictEqual(expected);
		expect(result.map(({ balance }) => balance)).toStrictEqual([0, 0, 0, 0]);
		expect(result[2]?.payment.items).toStrictEqual([{ itemId: "1", sum: 0.5 }]);
	});

	test("consumers and payers form separate groups even with unequal remainders", () => {
		const peers = [
			...participants,
			{ peerId: "D", createdAt },
			{ peerId: "E", createdAt },
		];
		const lines = [
			item(
				0.01,
				[share("A", 3), share("B", 2)],
				[share("B"), share("C"), share("D")],
			),
			item(0.01, [share("C"), share("D"), share("E")]),
		];
		const result = sums(
			lines,
			[share("A", 2), share("E", 3)],
			receiptId,
			peers,
		);
		expect(result.map(({ debt }) => debt.total)).toStrictEqual([
			0.01, 0, 0, 0.01, 0,
		]);
		expect(result.map(({ payment }) => payment.total)).toStrictEqual([
			0, 0, 0, 0.01, 0.01,
		]);
		expect(result.map(({ balance }) => balance)).toStrictEqual([
			0.01, 0, 0, 0, -0.01,
		]);
	});

	test("a later shared split joins two groups and pools earlier fractions", () => {
		const peers = [...participants, { peerId: "D", createdAt }];
		const other = [share("C"), share("D")];
		const bridge = [share("B"), share("C")];
		const lines = [
			item(0.01, equal, equal),
			item(0.01, other, other),
			item(0.01, bridge),
		];
		for (const order of [lines, lines.toReversed()]) {
			const result = sums(order, bridge, receiptId, peers);
			expect(result.map(({ debt }) => debt.total)).toStrictEqual([
				0.01, 0.01, 0.01, 0,
			]);
			expect(result.map(({ payment }) => payment.leftover)).toStrictEqual([
				0.01, 0.01, 0.01, 0,
			]);
			expect(result.map(({ balance }) => balance)).toStrictEqual([0, 0, 0, 0]);
		}
	});

	test("equivalent five-decimal payment and consumer weights cancel", () => {
		const result = sums(
			[item(10.02, [share("A", 3), share("B")])],
			[share("A", 0.00003), share("B", 0.00001)],
		);
		expect(result.map(({ debt }) => debt.total)).toStrictEqual([7.52, 2.5, 0]);
		expect(result.map(({ balance }) => balance)).toStrictEqual([0, 0, 0]);
	});

	test("exact halves and whole shares survive a 7:3 split", () => {
		const shares = [share("A", 7), share("B", 3)];
		expect(
			sums([item(0.45, shares)]).map(({ debt }) => debt.total),
		).toStrictEqual([0.32, 0.13, 0]);
		expect(sums([item(0.9, shares)])[0]?.debt).toStrictEqual({
			total: 0.63,
			items: [{ itemId: "0", sum: 0.63, hasShortage: false }],
			leftover: 0,
		});
	});

	test("different denominators preserve exact ties across items", () => {
		const lines = [
			item(0.01, [share("A"), share("B", 2)]),
			item(0.01, [share("A"), share("B", 5)]),
		];
		for (const order of [lines, lines.toReversed()]) {
			expect(sums(order).map(({ debt }) => debt.total)).toStrictEqual([
				0.01, 0.01, 0,
			]);
		}
	});

	test("the largest fractional share wins even when the receipt favors another peer", () => {
		const shares = [share("A"), share("B", 2), share("C", 4)];
		const result = sums([item(0.01, shares), item(0.02, equal)], [share("B")]);
		expect(result.map(({ debt }) => debt.total)).toStrictEqual([
			0.01, 0.01, 0.01,
		]);
		expect(result.map(({ balance }) => balance)).toStrictEqual([
			0.01, -0.02, 0.01,
		]);
	});

	test("a receipt-wide 1:5 split cancels the same ratio across lines", () => {
		const shares = [share("A"), share("B", 5)];
		const result = sums([item(1, shares), item(1.01, shares)], shares);
		expect(result.map(({ balance }) => balance)).toStrictEqual([0, 0, 0]);
	});

	test("rounds fractional quantities per line before splitting", () => {
		const line = item(2.01, equal, [], 0.5);
		const result = sums([line, line, item(500, [share("C")], [], 0.00001)]);
		expect(result.map(({ debt }) => debt.total)).toStrictEqual([
			1.01, 1.01, 0.01,
		]);
		expect(result[0]?.payment.total).toBe(2.03);
	});

	test("large totals retain the single remaining cent", () => {
		const result = sums([item(70_000_000_000_000, [...equal, share("C")])]);
		expect(result.map(({ debt }) => debt.total)).toStrictEqual([
			23_333_333_333_333.34, 23_333_333_333_333.33, 23_333_333_333_333.33,
		]);
	});

	test("rejects a consumer missing from the receipt", () => {
		expect(() => sums([item(10, [share("missing")])])).toThrow(/consumer/);
	});
});
