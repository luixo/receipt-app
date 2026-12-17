import { test } from "~tests/frontend/fixtures";

test("Signed-out navigation", async ({
	api,
	page,
	stickyMenu,
	expectScreenshotWithSchemes,
}) => {
	api.mockUtils.noAuthPage();
	await page.navigate({ to: "/login" });
	await expectScreenshotWithSchemes("signed-out", {
		locator: stickyMenu,
		noStickyMenuMask: true,
		pixelsPreset: "surface",
		shift: 4,
	});
});

test("Signed-in navigation with a pending connection", async ({
	api,
	faker,
	page,
	stickyMenu,
	expectScreenshotWithSchemes,
}) => {
	await api.mockUtils.authPage();
	api.mockFirst("userConnectionIntentions.getAll", {
		inbound: [
			{ user: { id: faker.string.uuid(), email: faker.internet.email() } },
		],
		outbound: [],
	});
	await page.navigate({ to: "/settings" });
	await expectScreenshotWithSchemes("signed-in", {
		locator: stickyMenu,
		noStickyMenuMask: true,
		pixelsPreset: "surface",
		shift: 4,
	});
});
