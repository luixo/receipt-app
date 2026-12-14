import { expect } from "~tests/frontend/fixtures";

import { test } from "./utils";

test("Debts screen Lighthouse audit", async ({ mockDebts, runAudit }) => {
	await mockDebts();
	const { "agentic-browsing": agenticBrowsing, ...scores } = await runAudit({
		to: "/debts",
	});
	expect([0.49, 0.5]).toContain(agenticBrowsing);
	expect(scores).toStrictEqual({
		accessibility: 0.83,
		"best-practices": 1,
		seo: 0.9,
	});
});
