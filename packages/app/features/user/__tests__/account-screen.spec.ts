import { TRPCError } from "@trpc/server";

import { expect } from "~tests/frontend/fixtures";

import { test } from "./utils";

test.describe("Receipt export", () => {
	test("downloads a ZIP from the account page", async ({ page, mockBase }) => {
		await mockBase();
		await page.route("**/api/receipt-export", (route) =>
			route.fulfill({
				contentType: "application/zip",
				body: Buffer.from("PK-test"),
			}),
		);
		await page.navigate({ to: "/user" });
		const pending = page.waitForEvent("download");
		await page
			.getByRole("button", { name: "Export my receipts and debts (ZIP)" })
			.click();
		const download = await pending;
		expect(download.suggestedFilename()).toBe("receipts.zip");
		await expect(download.failure()).resolves.toBeNull();
		await page.expectUrl({ to: "/user" });
	});

	test("offers a retry after a failed download", async ({
		page,
		mockBase,
		verifyToastTexts,
		consoleManager,
	}) => {
		await mockBase();
		consoleManager.ignore("the server responded with a status of 503");
		await page.route("**/api/receipt-export", (route) =>
			route.fulfill({ status: 503 }),
		);
		await page.navigate({ to: "/user" });
		const button = page.getByRole("button", {
			name: "Export my receipts and debts (ZIP)",
		});
		await button.click();
		await verifyToastTexts(
			"Could not save the export. Check your connection and try again.",
		);
		await expect(button).toBeEnabled();
	});
});

test.describe("Avatar", () => {
	test.describe("editor open", () => {
		test.beforeEach(async ({ mockBase, page, avatarButton }) => {
			await mockBase();
			await page.navigate({ to: "/user" });
			await avatarButton.click();
		});

		test("user can upload an avatar", async ({
			api,
			saveAvatarButton,
			snapshotQueries,
			awaitCacheKey,
			verifyToastTexts,
			faker,
			uploadTestImage,
		}) => {
			api.mockFirst("user.changeAvatar", { url: faker.image.url() });

			await uploadTestImage();
			await expect(saveAvatarButton).toBeEnabled();

			await snapshotQueries(async () => {
				await saveAvatarButton.click();
				await awaitCacheKey("user.changeAvatar");
				await verifyToastTexts();
			});
		});

		test("user can close avatar editor", async ({
			avatarButton,
			closeAvatarEditorButton,
			saveAvatarButton,
		}) => {
			await expect(closeAvatarEditorButton).toBeVisible();
			await expect(saveAvatarButton).toBeVisible();

			await closeAvatarEditorButton.click();

			await expect(closeAvatarEditorButton).toBeHidden();
			await expect(saveAvatarButton).toBeHidden();
			await expect(avatarButton).toBeVisible();
		});

		test("user can zoom in avatar", async ({
			zoomSlider,
			changeSlider,
			uploadTestImage,
		}) => {
			await uploadTestImage();
			await expect(zoomSlider).toBeVisible();

			const initialValue = await zoomSlider.evaluate(
				(el) => (el as HTMLInputElement).value,
			);

			await changeSlider(zoomSlider, 0.6);
			await expect(zoomSlider).toHaveValue("3.4");

			const newValue = await zoomSlider.evaluate(
				(el) => (el as HTMLInputElement).value,
			);
			expect(Number(newValue)).toBeGreaterThan(Number(initialValue));
		});
	});

	test("user can remove an avatar", async ({
		page,
		api,
		mockBase,
		avatarButton,
		removeAvatarButton,
		snapshotQueries,
		awaitCacheKey,
		verifyToastTexts,
		faker,
		modal,
	}) => {
		await mockBase({ avatarUrl: faker.image.url() });
		api.mockFirst("user.changeAvatar", undefined);

		await page.navigate({ to: "/user" });
		await avatarButton.click();
		await expect(removeAvatarButton).toBeVisible();

		await removeAvatarButton.click();

		const dialog = modal("Remove avatar");
		await expect(dialog).toBeVisible();

		const yesButton = dialog.getByRole("button", { name: "Yes" });
		const noButton = dialog.getByRole("button", { name: "No" });
		await expect(yesButton).toBeVisible();
		await expect(noButton).toBeVisible();

		// "No" closes the dialog without triggering any mutation
		await snapshotQueries(async () => {
			await noButton.click();
			await expect(dialog).toBeHidden();
		});

		// Reopen and confirm removal
		await removeAvatarButton.click();
		await expect(dialog).toBeVisible();

		await snapshotQueries(async () => {
			await yesButton.click();
			await awaitCacheKey("user.changeAvatar");
			await verifyToastTexts();
		});
	});
});

test.describe("Password change", () => {
	test.beforeEach(async ({ mockBase, page, changePasswordShowButton }) => {
		await mockBase();
		await page.navigate({ to: "/user" });
		await changePasswordShowButton.click();
	});

	test.describe("Invalid form disables submit button", () => {
		test("on empty fields", async ({ submitPasswordButton }) => {
			await expect(submitPasswordButton).toBeDisabled();
		});

		test("on only prevPassword filled", async ({
			prevPasswordField,
			submitPasswordButton,
		}) => {
			await prevPasswordField.fill("strong-password");
			await expect(submitPasswordButton).toBeDisabled();
		});

		test("on valid prevPassword and password but empty retype", async ({
			prevPasswordField,
			passwordField,
			submitPasswordButton,
		}) => {
			await prevPasswordField.fill("strong-password");
			await passwordField.fill("new-password-123");
			await expect(submitPasswordButton).toBeDisabled();
		});

		test("on mismatched passwords", async ({
			prevPasswordField,
			passwordField,
			passwordRetypeField,
			submitPasswordButton,
		}) => {
			await prevPasswordField.fill("strong-password");
			await passwordField.fill("new-password-123");
			await passwordRetypeField.fill("different-password-456");
			await expect(submitPasswordButton).toBeDisabled();
		});

		test("on too short password", async ({
			prevPasswordField,
			passwordField,
			passwordRetypeField,
			submitPasswordButton,
		}) => {
			await prevPasswordField.fill("short");
			await passwordField.fill("short");
			await passwordRetypeField.fill("short");
			await expect(submitPasswordButton).toBeDisabled();
		});
	});

	test("'user.changePassword' mutation", async ({
		api,
		prevPasswordField,
		passwordField,
		passwordRetypeField,
		submitPasswordButton,
		snapshotQueries,
		awaitCacheKey,
		verifyToastTexts,
		withLoader,
	}) => {
		api.mockFirst("user.changePassword", () => {
			throw new TRPCError({
				code: "UNAUTHORIZED",
				message: `Mock "user.changePassword" error`,
			});
		});

		await prevPasswordField.fill("current-password-123");
		await passwordField.fill("new-strong-password-456");
		await passwordRetypeField.fill("new-strong-password-456");
		await expect(submitPasswordButton).toBeEnabled();

		await snapshotQueries(async () => {
			await submitPasswordButton.click();
			await awaitCacheKey("user.changePassword", { error: 1 });
			await verifyToastTexts(
				`Error changing password: Mock "user.changePassword" error`,
			);
		});

		// Form retains values after error — no need to re-fill
		const pause = api.createPause();
		api.mockFirst("user.changePassword", async () => {
			await pause.promise;
		});
		const buttonWithLoader = withLoader(submitPasswordButton);
		await expect(buttonWithLoader).toBeHidden();

		await snapshotQueries(
			async () => {
				await submitPasswordButton.click();
				await expect(submitPasswordButton).toBeDisabled();
				await expect(buttonWithLoader).toBeVisible();
				await awaitCacheKey("user.changePassword", { pending: 1 });
			},
			{ name: "loading" },
		);

		await snapshotQueries(
			async () => {
				pause.resolve();
				await awaitCacheKey("user.changePassword");
				await expect(buttonWithLoader).toBeHidden();
			},
			{ name: "success", skipQueries: true },
		);
	});
});

test("'user.logout' mutation", async ({
	page,
	api,
	mockBase,
	logoutButton,
	snapshotQueries,
	awaitCacheKey,
	verifyToastTexts,
	withLoader,
}) => {
	await mockBase();
	api.mockFirst("user.logout", () => {
		throw new TRPCError({
			code: "INTERNAL_SERVER_ERROR",
			message: `Mock "user.logout" error`,
		});
	});
	await page.navigate({ to: "/user" });

	await snapshotQueries(async () => {
		await logoutButton.click();
		await awaitCacheKey("user.logout", { error: 1 });
		await verifyToastTexts(`Logout failed: Mock "user.logout" error`);
	});
	await page.expectUrl({ to: "/user" });

	api.mockUtils.noAuthPage();
	const pause = api.createPause();
	api.mockFirst("user.logout", async () => {
		await pause.promise;
	});
	const buttonWithLoader = withLoader(logoutButton);
	await expect(buttonWithLoader).toBeHidden();

	await snapshotQueries(
		async () => {
			await logoutButton.click();
			await expect(logoutButton).toBeDisabled();
			await expect(buttonWithLoader).toBeVisible();
			await awaitCacheKey("user.logout", { pending: 1 });
		},
		{ name: "loading" },
	);

	await snapshotQueries(
		async () => {
			pause.resolve();
			await awaitCacheKey("user.logout");
			await verifyToastTexts("Logout successful, redirecting..");
			await page.expectUrl({ to: "/receipts" });
		},
		{
			name: "success",
			skipQueries: true,
			blacklistKeys: "receipts.getPaged",
		},
	);
});
