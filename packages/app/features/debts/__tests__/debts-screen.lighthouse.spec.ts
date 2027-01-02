import { expect } from "~tests/frontend/fixtures";

import { test } from "./utils";

test("Debts screen Lighthouse audit", async ({ mockDebts, runAudit }) => {
	await mockDebts();
	const scores = await runAudit({
		to: "/debts",
	});
	// The agentic score includes layout shift when the web font loads.
	const agenticScore = scores["agentic-browsing"];
	expect(agenticScore).toBeGreaterThanOrEqual(0.95);
	expect(scores).toStrictEqual({
		accessibility: 0.9,
		"best-practices": 1,
		seo: 0.9,
		"agentic-browsing": agenticScore,
	});
});
