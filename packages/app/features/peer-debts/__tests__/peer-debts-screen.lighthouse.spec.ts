import { expect } from "~tests/frontend/fixtures";

import { test } from "./utils";

test("Peer debts screen Lighthouse audit", async ({ mockDebts, runAudit }) => {
	const { debtPeer } = await mockDebts();
	const scores = await runAudit({
		to: "/debts/peer/$id",
		params: { id: debtPeer.id },
	});
	// The agentic score includes layout shift, which varies between runs.
	const agenticScore = scores["agentic-browsing"];
	expect(agenticScore).toBeGreaterThanOrEqual(0.45);
	expect(scores).toStrictEqual({
		accessibility: 0.69,
		"best-practices": 1,
		seo: 0.9,
		"agentic-browsing": agenticScore,
	});
});
