import { expect } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

import { test } from "./utils";

test(
	"Card on user page",
	onlyOn.biggest,
	async ({
		page,
		mockBase,
		emailVerificationCard,
		expectScreenshotWithSchemes,
	}) => {
		await mockBase();
		await page.navigate({ to: "/user" });
		await expect(emailVerificationCard).toBeVisible();
		await expectScreenshotWithSchemes("user-page", {
			locator: emailVerificationCard,
			pixelsPreset: "surface",
			shift: 8,
		});
	},
);

test(
	"Loading",
	onlyOn.biggest,
	async ({
		page,
		api,
		mockBase,
		emailVerificationCard,
		resendButton,
		expectScreenshotWithSchemes,
		faker,
		awaitCacheKey,
	}) => {
		await mockBase();
		const resendPause = api.createPause();
		api.mockFirst("user.resendEmail", async () => {
			await resendPause.promise;
			return { email: faker.internet.email() };
		});
		await page.navigate({ to: "/user" });
		await resendButton.click();
		await awaitCacheKey("user.resendEmail", { pending: 1 });
		await expectScreenshotWithSchemes("loading", {
			locator: emailVerificationCard,
			pixelsPreset: "surface",
			shift: 8,
		});
		resendPause.resolve();
	},
);

test(
	"Success",
	onlyOn.biggest,
	async ({
		page,
		api,
		mockBase,
		emailVerificationCard,
		resendButton,
		expectScreenshotWithSchemes,
		awaitCacheKey,
	}) => {
		await mockBase();
		api.mockFirst("user.resendEmail", { email: "verification@example.com" });
		await page.navigate({ to: "/user" });
		await resendButton.click();
		await awaitCacheKey("user.resendEmail");
		await expectScreenshotWithSchemes("success", {
			locator: emailVerificationCard,
			pixelsPreset: "surface",
			shift: 8,
		});
	},
);
