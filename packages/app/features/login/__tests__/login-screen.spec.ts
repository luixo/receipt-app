import { TRPCError } from "@trpc/server";

import { expect } from "~tests/frontend/fixtures";

import { test } from "./utils";

test("On load", async ({ page, api, loginButton, snapshotQueries }) => {
	api.mockUtils.noAuthPage();

	await snapshotQueries(() => page.navigate({ to: "/login" }), {
		whitelistKeys: "user.get",
	});
	await expect(page).toHaveTitle("RA - Login");
	await expect(
		page.getByRole("heading", { level: 1, name: "Login" }),
	).toBeVisible();
	await expect(loginButton).toBeDisabled();
});

test("Telegram login preserves launch data and waits for Link bot", async ({
	page,
	awaitCacheKey,
	api,
	fields,
	loginButton,
	injectTelegramInitData,
	verifyToastTexts,
	snapshotQueries,
}) => {
	api.mockUtils.noAuthPage();
	const data = new URLSearchParams({
		user: JSON.stringify({ id: 42, first_name: "Test User" }),
		hash: "test",
	}).toString();
	await injectTelegramInitData(data);
	const botHash = `#tgWebAppData=${encodeURIComponent(data)}`;
	await page.addInitScript((hash) => {
		history.replaceState(history.state, "", hash);
	}, botHash);
	await page.navigate({ to: "/login", search: { bot: "telegram" } });
	await snapshotQueries(
		async () => {
			const { user, peer } = await api.mockUtils.authPage();
			api.mockFirst("auth.login", { user, peer });
			api.mockFirst("auth.getBotLink", []);
			await fields.email.fill(user.email);
			await fields.password.fill("test-password");
			await loginButton.click();
			await verifyToastTexts("Login successful, redirecting..");
			await awaitCacheKey("auth.getBotLink");
			await page.expectUrl({
				to: "/bot",
				search: { bot: "telegram" },
				hash: botHash,
			});
		},
		{
			blacklistKeys: ["auth.login"],
		},
	);
});

test.describe("Form", () => {
	test("a required password reset offers an email link before signing in", async ({
		api,
		page,
		fields,
		loginButton,
		modal,
		awaitCacheKey,
		verifyToastTexts,
	}) => {
		api.mockUtils.noAuthPage();
		api.mockFirst("auth.login", () => {
			throw new TRPCError({ code: "PRECONDITION_FAILED" });
		});
		api.mockFirst("resetPasswordIntentions.add", () => undefined);
		await page.navigate({ to: "/login" });
		const email = "person@example.org";
		await fields.email.fill(email);
		await fields.password.fill("old-password");
		await loginButton.click();
		const prompt = modal("Reset your password");
		await expect(prompt).toContainText("Your old password no longer works.");
		await expect(prompt.getByRole("textbox", { name: "Email" })).toHaveValue(
			email,
		);
		await prompt
			.getByRole("button", { name: "Send email with a reset link" })
			.click();
		await awaitCacheKey("resetPasswordIntentions.add", { input: { email } });
		await verifyToastTexts(`Password reset link was sent to email "${email}"`);
		await expect(prompt).toContainText(
			`Reset password link was sent to ${email}`,
		);
		await page.expectUrl({ to: "/login" });
	});

	test("Invalid form disables submit button", async ({
		page,
		api,
		loginButton,
		fields,
	}) => {
		api.mockUtils.noAuthPage();

		await page.navigate({ to: "/login" });
		await fields.email.fill("this-is-not-email-address");
		await fields.password.fill("-");
		await expect(loginButton).toBeDisabled();
	});

	test("'auth.login' mutation", async ({
		page,
		api,
		faker,
		loginButton,
		fields,
		snapshotQueries,
		withLoader,
		verifyToastTexts,
		awaitCacheKey,
	}) => {
		api.mockUtils.noAuthPage();
		const mockErrorMessage = `Mock "auth.login" error`;
		api.mockFirst("auth.login", () => {
			throw new TRPCError({
				code: "UNAUTHORIZED",
				message: mockErrorMessage,
			});
		});

		await page.navigate({ to: "/login", search: { redirect: "/receipts" } });
		await fields.email.fill(faker.internet.email());
		await fields.password.fill(faker.internet.password());
		await snapshotQueries(
			async () => {
				await loginButton.click();
				await awaitCacheKey("auth.login", { error: 1 });
				await verifyToastTexts(`Login failed: ${mockErrorMessage}`);
			},
			{
				whitelistKeys: "user.get",
			},
		);
		await page.expectUrl({ to: "/login", search: { redirect: "/receipts" } });

		const loginPause = api.createPause();
		await api.mockUtils.authPage();
		api.mockFirst("auth.login", async () => {
			await loginPause.promise;
			return {
				user: {
					id: "test- user-id",
					verified: true,
					avatarUrl: undefined,
					role: undefined,
				},
				peer: { name: "Test peer" },
			};
		});
		const buttonWithLoader = withLoader(loginButton);
		await expect(buttonWithLoader).toBeHidden();
		await snapshotQueries(
			async () => {
				await loginButton.click();
				await awaitCacheKey("auth.login", { pending: 1 });
				await expect(buttonWithLoader).toBeVisible();
				await verifyToastTexts();
			},
			{ name: "loading", whitelistKeys: "user.get" },
		);
		await expect(loginButton).toBeDisabled();
		await expect(buttonWithLoader).toBeVisible();
		const inputs = await page.locator("input").all();
		for (const input of inputs) {
			await expect(input).toBeDisabled();
		}

		await snapshotQueries(
			async () => {
				loginPause.resolve();
				await awaitCacheKey("auth.login");
				await verifyToastTexts("Login successful, redirecting..");
			},
			{
				whitelistKeys: "user.get",
				blacklistKeys: "receipts.getPaged",
				name: "success",
			},
		);
		await page.expectUrl({ to: "/receipts" });
	});
});

test.describe("Forgot password modal", () => {
	test("Forgot password modal opens and closes", async ({
		page,
		api,
		forgotPasswordButton,
		resetModal,
		modalCross,
	}) => {
		api.mockUtils.noAuthPage();

		await page.navigate({ to: "/login" });
		await expect(resetModal).toBeHidden();
		await forgotPasswordButton.click();
		await expect(resetModal).toBeVisible();
		await modalCross.click();
		await expect(resetModal).toBeHidden();
		await page.expectUrl({ to: "/login" });
	});

	test("Reset form with invalid email disables submit button", async ({
		page,
		api,
		forgotPasswordButton,
		resetSubmitButton,
		resetEmailField,
	}) => {
		api.mockUtils.noAuthPage();

		await page.navigate({ to: "/login" });
		await forgotPasswordButton.click();
		await resetEmailField.fill("this-is-not-email-address");
		await expect(resetSubmitButton).toBeDisabled();
	});

	test("'resetPasswordIntentions.add' mutation", async ({
		page,
		api,
		forgotPasswordButton,
		resetSubmitButton,
		resetModal,
		resetEmailField,
		snapshotQueries,
		withLoader,
		verifyToastTexts,
		awaitCacheKey,
		faker,
	}) => {
		api.mockUtils.noAuthPage();
		api.mockFirst("resetPasswordIntentions.add", () => {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: `Mock "resetPasswordIntentions.add" error`,
			});
		});

		await page.navigate({ to: "/login" });
		await forgotPasswordButton.click();
		const resetEmail = faker.internet.email();
		await resetEmailField.fill(resetEmail);
		await snapshotQueries(
			async () => {
				await resetSubmitButton.click();
				await awaitCacheKey("resetPasswordIntentions.add", { error: 1 });
				await verifyToastTexts(
					`Password reset failed: Mock "resetPasswordIntentions.add" error`,
				);
			},
			{ name: "error" },
		);
		await expect(resetModal).toBeVisible();
		await page.expectUrl({ to: "/login" });

		const resetPause = api.createPause();
		api.mockFirst("resetPasswordIntentions.add", async () => {
			await resetPause.promise;
			return undefined;
		});
		const buttonWithLoader = withLoader(resetSubmitButton);
		await expect(buttonWithLoader).toBeHidden();
		await snapshotQueries(
			async () => {
				await resetSubmitButton.click();
				await awaitCacheKey("resetPasswordIntentions.add", { pending: 1 });
				await expect(buttonWithLoader).toBeVisible();
				await verifyToastTexts();
			},
			{ name: "loading" },
		);
		await expect(resetSubmitButton).toBeDisabled();
		await expect(resetEmailField).toBeDisabled();
		await expect(buttonWithLoader).toBeVisible();

		await snapshotQueries(
			async () => {
				resetPause.resolve();
				await awaitCacheKey("resetPasswordIntentions.add");
				await verifyToastTexts(
					`Password reset link was sent to email "${resetEmail}"`,
				);
			},
			{ name: "success", skipQueries: true },
		);
		await expect(resetModal).toHaveText(
			new RegExp(`Reset password link was sent to ${resetEmail}`),
		);
		await page.expectUrl({ to: "/login" });
	});
});
