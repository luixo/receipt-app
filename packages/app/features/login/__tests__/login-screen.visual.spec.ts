import { TRPCError } from "@trpc/server";

import { expect } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

import { test } from "./utils";

test(
	"Yellow shell themes",
	onlyOn.smallest,
	async ({ api, page, expectScreenshotWithSchemes }) => {
		api.mockUtils.noAuthPage();
		await page.navigate({ to: "/login" });
		await page.getByRole("button", { name: "Show theme controls" }).click();
		for (const name of ["Decker", "MacPaint"]) {
			await page
				.getByRole("combobox", { name: "Theme" })
				.selectOption({ label: name });
			await expectScreenshotWithSchemes(name, {
				noStickyMenuMask: true,
				// The shell stays yellow; wait for the panel to change modes.
				pixelsPreset: "retroPanel",
				shift: [16, 64],
			});
		}
	},
);

test("Telegram login alert", async ({
	api,
	page,
	expectScreenshotWithSchemes,
}) => {
	api.mockUtils.noAuthPage();
	await page.navigate({ to: "/login", search: { bot: "telegram" } });
	const alert = page.getByRole("alert", { name: "Bot linking" });
	await expect(alert).toBeVisible();
	await expect(alert).toHaveAccessibleDescription(
		"You're logging in to link your Telegram bot.",
	);
	await expectScreenshotWithSchemes("telegram", {
		noStickyMenuMask: true,
	});
});

test(
	"Regular usage",
	onlyOn.mobile,
	async ({ api, page, fields, faker, expectScreenshotWithSchemes }) => {
		api.mockUtils.noAuthPage();

		await page.navigate({ to: "/login" });
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Login");
		await expectScreenshotWithSchemes("empty");
		await fields.email.fill(faker.internet.email());
		await fields.password.fill(faker.internet.password());
		await page
			.locator("div", { has: fields.password, hasNot: fields.email })
			.locator("button")
			.click();

		await expectScreenshotWithSchemes("filled");
	},
);

test(
	"'auth.login' mutation",
	onlyOn.mobile,
	async ({
		page,
		api,
		faker,
		loginButton,
		withLoader,
		expectScreenshotWithSchemes,
		fields,
	}) => {
		api.mockUtils.noAuthPage();
		const loginPause = api.createPause();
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

		await page.navigate({ to: "/login" });
		await fields.email.fill(faker.internet.email());
		await fields.password.fill(faker.internet.password());
		await loginButton.click();
		await expect(withLoader(loginButton)).toBeVisible();

		await expectScreenshotWithSchemes("loading");
	},
);

test("Errors in fields", async ({
	api,
	page,
	fields,
	expectScreenshotWithSchemes,
}) => {
	api.mockUtils.noAuthPage();

	await page.navigate({ to: "/login" });
	await fields.email.fill("this-is-not-email-address");
	await fields.password.fill("-");

	await expectScreenshotWithSchemes("fill-errors");
});

test(
	"Forgot password modal",
	onlyOn.middle,
	async ({
		api,
		page,
		forgotPasswordButton,
		resetSubmitButton,
		resetModal,
		resetEmailField,
		expectScreenshotWithSchemes,
		faker,
	}) => {
		api.mockUtils.noAuthPage();

		await page.navigate({ to: "/login" });
		await forgotPasswordButton.click();
		await expect(resetModal).toBeVisible();

		await expectScreenshotWithSchemes("modal/open", { overlay: resetModal });
		await resetEmailField.fill(faker.internet.email());
		await expect(resetSubmitButton).toHaveText("Send email with a reset link");
		await expectScreenshotWithSchemes("modal/filled", { overlay: resetModal });
	},
);

test(
	"'resetPasswordIntentions.add' mutation",
	onlyOn.middle,
	async ({
		page,
		api,
		forgotPasswordButton,
		resetSubmitButton,
		resetModal,
		withLoader,
		expectScreenshotWithSchemes,
		awaitCacheKey,
		clearToasts,
		faker,
		resetEmailField,
	}) => {
		api.mockUtils.noAuthPage();
		const resetErrorPause = api.createPause();
		api.mockFirst("resetPasswordIntentions.add", async () => {
			await resetErrorPause.promise;
			throw new TRPCError({
				code: "NOT_FOUND",
				message: "Mock 'resetPasswordIntentions.add' error",
			});
		});

		await page.navigate({ to: "/login" });
		await forgotPasswordButton.click();
		await resetEmailField.fill(faker.internet.email());
		await resetSubmitButton.click();
		resetErrorPause.resolve();
		await awaitCacheKey("resetPasswordIntentions.add", { error: 1 });
		await clearToasts();

		await expectScreenshotWithSchemes("modal/error", { overlay: resetModal });

		const resetPause = api.createPause();
		api.mockFirst("resetPasswordIntentions.add", async () => {
			await resetPause.promise;
			return undefined;
		});
		await resetSubmitButton.click();
		await expect(withLoader(resetSubmitButton)).toBeVisible();

		await expectScreenshotWithSchemes("modal/loading", { overlay: resetModal });

		resetPause.resolve();
		await awaitCacheKey("resetPasswordIntentions.add");
		await clearToasts();

		await expectScreenshotWithSchemes("modal/success", { overlay: resetModal });
	},
);

test(
	"Reset form errors in fields",
	onlyOn.middle,
	async ({
		api,
		page,
		forgotPasswordButton,
		resetEmailField,
		resetModal,
		expectScreenshotWithSchemes,
	}) => {
		api.mockUtils.noAuthPage();

		await page.navigate({ to: "/login" });
		await forgotPasswordButton.click();
		await resetEmailField.fill("this-is-not-email-address");

		await expectScreenshotWithSchemes("modal/fill-errors", {
			overlay: resetModal,
		});
	},
);
