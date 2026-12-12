import { test } from "~tests/frontend/fixtures";

test("Playground page", async ({ page, api, expectScreenshotWithSchemes }) => {
	await api.mockUtils.authPage();
	await page.navigate({ to: "/playground" });
	await page.addStyleTag({
		content: `[data-testid="sticky-menu"] { display: none }`,
	});
	await expectScreenshotWithSchemes("screen.png", {
		fullPage: true,
		noStickyMenuMask: true,
	});
});
