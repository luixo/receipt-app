import { onlyOn } from "~tests/frontend/tags";

import { test } from "./outbound-connection-intention.utils";

test(
	"Row",
	onlyOn.smallest,
	async ({
		page,
		mockConnectionIntentions,
		expectScreenshotWithSchemes,
		awaitCacheKey,
	}) => {
		await mockConnectionIntentions({ outboundAmount: 1 });
		await page.navigate({ to: "/peers/connections" });
		await awaitCacheKey("userConnectionIntentions.getAll");
		await expectScreenshotWithSchemes("row", {
			locator: page.getByTestId("outbound-connection-intention"),
		});
	},
);
