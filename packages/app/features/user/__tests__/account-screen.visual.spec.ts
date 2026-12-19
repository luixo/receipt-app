import { expect } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

import { test } from "./utils";

test.beforeEach(async ({ mockBase, page }) => {
	await mockBase();
	await page.navigate({ to: "/user" });
});

test(
	"All panels hidden",
	onlyOn.mobile,
	async ({ page, expectScreenshotWithSchemes }) => {
		await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
		await expectScreenshotWithSchemes("all-panels-hidden");
	},
);

test("All panels open", async ({
	page,
	avatarButton,
	changePasswordShowButton,
	closeAvatarEditorButton,
	expectScreenshotWithSchemes,
}) => {
	await avatarButton.click();
	await expect(closeAvatarEditorButton).toBeVisible();
	await changePasswordShowButton.click();
	await expect(
		page.getByRole("textbox", { name: "Current password" }),
	).toBeVisible();
	await expectScreenshotWithSchemes("all-panels-open");
});

test(
	"Avatar upload mutation loading state",
	onlyOn.biggest,
	async ({
		api,
		avatarButton,
		avatarForm,
		saveAvatarButton,
		expectScreenshotWithSchemes,
		faker,
		uploadTestImage,
	}) => {
		const pause = api.createPause();
		api.mockFirst("user.changeAvatar", async () => {
			await pause.promise;
			return { url: faker.image.url() };
		});
		await avatarButton.click();
		await uploadTestImage();
		await expect(saveAvatarButton).toBeEnabled();
		await saveAvatarButton.click();
		await expect(saveAvatarButton).toBeDisabled();
		await expectScreenshotWithSchemes("avatar-upload-loading", {
			locator: avatarForm,
			pixelsPreset: "avatar",
		});
		pause.resolve();
	},
);

test(
	"Password form with errors",
	onlyOn.biggest,
	async ({
		changePasswordShowButton,
		prevPasswordField,
		passwordField,
		passwordRetypeField,
		passwordForm,
		expectScreenshotWithSchemes,
	}) => {
		await changePasswordShowButton.click();
		await prevPasswordField.fill("short");
		await prevPasswordField.blur();
		await passwordField.fill("new-password-123");
		await passwordField.blur();
		await passwordRetypeField.fill("different-password-456");
		await passwordRetypeField.blur();
		await expectScreenshotWithSchemes("password-form-errors", {
			locator: passwordForm,
			pixelsPreset: "surface",
			shift: [200, 40],
		});
	},
);

test(
	"Logout button loading state",
	onlyOn.biggest,
	async ({ api, logoutButton, expectScreenshotWithSchemes }) => {
		api.mockUtils.noAuthPage();
		const pause = api.createPause();
		api.mockFirst("user.logout", async () => {
			await pause.promise;
		});
		await logoutButton.click();
		await expect(logoutButton).toBeDisabled();
		await expectScreenshotWithSchemes("logout-loading", {
			locator: logoutButton,
		});
		pause.resolve();
	},
);
