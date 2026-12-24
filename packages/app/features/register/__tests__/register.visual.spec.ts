import { TRPCError } from "@trpc/server";

import { expect } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

import { test } from "./utils";

test(
	"Regular usage",
	onlyOn.mobile,
	async ({
		api,
		page,
		fields,
		fillValidFields,
		expectScreenshotWithSchemes,
	}) => {
		api.mockUtils.noAuthPage();

		await page.navigate({ to: "/register" });
		await expect(page.getByRole("heading", { level: 1 })).toHaveText(
			"Register",
		);
		await expectScreenshotWithSchemes("empty");
		await fillValidFields();
		const { password, passwordRetype } = fields;
		await page
			.locator("div", { has: passwordRetype, hasNot: password })
			.locator("button")
			.click();

		await expectScreenshotWithSchemes("filled");
	},
);

test(
	"'auth.register' mutation",
	onlyOn.mobile,
	async ({
		page,
		api,
		fillValidFields,
		registerButton,
		expectScreenshotWithSchemes,
		awaitCacheKey,
		clearToasts,
	}) => {
		api.mockUtils.noAuthPage();
		const registerErrorPause = api.createPause();
		api.mockFirst("auth.register", async () => {
			await registerErrorPause.promise;
			throw new TRPCError({
				code: "CONFLICT",
				message: "Email already exist",
			});
		});

		await page.navigate({ to: "/register" });
		await fillValidFields();
		await registerButton.click();
		await clearToasts();
		registerErrorPause.resolve();
		await awaitCacheKey("auth.register", { error: 1 });
		await clearToasts();

		// TODO: Figure out what error should look like on register action
		// await expectScreenshotWithSchemes("error");

		const registerPause = api.createPause();
		api.mockFirst("auth.register", async ({ next }) => {
			await registerPause.promise;
			return next();
		});
		await registerButton.click();
		await clearToasts();

		await expectScreenshotWithSchemes("loading");
	},
);

test("Errors in fields", async ({
	api,
	page,
	fillInvalidFields,
	expectScreenshotWithSchemes,
}) => {
	api.mockUtils.noAuthPage();

	await page.navigate({ to: "/register" });
	await fillInvalidFields();

	await expectScreenshotWithSchemes("fill-errors");
});
