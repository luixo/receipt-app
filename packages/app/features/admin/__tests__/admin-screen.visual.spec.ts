import { expect } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

import { test } from "./utils";

test.beforeEach(async ({ page, mockAdmin, awaitCacheKey }) => {
	await mockAdmin();
	await page.navigate({ to: "/admin" });
	await awaitCacheKey("admin.users");
});

test("default admin and candidate cards", async ({
	adminCards,
	adminCardsBlock,
	expectScreenshotWithSchemes,
}) => {
	await expect(adminCards).toHaveCount(3);
	await expectScreenshotWithSchemes("default-cards", {
		locator: adminCardsBlock,
		pixelsPreset: "surface",
		shift: 16,
	});
});

test(
	"Become confirmation",
	onlyOn.middle,
	async ({ becomeButton, becomeDialog, expectScreenshotWithSchemes }) => {
		await becomeButton.first().click();
		await expect(becomeDialog).toBeVisible();
		await expectScreenshotWithSchemes("become-confirmation", {
			locator: becomeDialog,
			pixelsPreset: "surface",
			shift: 16,
		});
	},
);

test("impersonated admin and remaining candidate cards", async ({
	adminCards,
	adminCardsBlock,
	becomeButton,
	becomeDialog,
	page,
	expectScreenshotWithSchemes,
}) => {
	await becomeButton.first().click();
	await becomeDialog.getByRole("button", { name: "Yes" }).click();
	await expect(
		page.getByRole("button", { name: "Reset to self" }),
	).toBeVisible();
	await expect(adminCards).toHaveCount(2);
	await expectScreenshotWithSchemes("impersonated-cards", {
		locator: adminCardsBlock,
		pixelsPreset: "surface",
		shift: 16,
	});
});

test("full screen with masked cards", async ({
	page,
	adminCardsBlock,
	expectScreenshotWithSchemes,
}) => {
	await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
	await expectScreenshotWithSchemes("full-screen", {
		mask: [adminCardsBlock],
	});
});
