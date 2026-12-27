import { TRPCError } from "@trpc/server";

import { expect } from "~tests/frontend/fixtures";

import { test } from "./utils";

test("On load", async ({ page, api, registerButton, snapshotQueries }) => {
	api.mockUtils.noAuthPage();

	await snapshotQueries(() => page.navigate({ to: "/register" }));
	await expect(page).toHaveTitle("RA - Register");
	await expect(registerButton).toBeDisabled();
});

test("Invalid form disables submit button", async ({
	page,
	api,
	registerButton,
	fillInvalidFields,
}) => {
	api.mockUtils.noAuthPage();

	await page.navigate({ to: "/register" });
	await fillInvalidFields();
	await expect(registerButton).toBeDisabled();
});

test("Different valid passwords block registration until they match", async ({
	page,
	api,
	registerButton,
	fields,
	fillValidFields,
}) => {
	api.mockUtils.noAuthPage();
	await page.navigate({ to: "/register" });
	await fillValidFields();
	await fields.passwordRetype.fill("other-password");
	await expect(registerButton).toBeDisabled();
	await expect(page.getByText("Passwords don't match")).toBeVisible();
	await fields.password.fill("other-password");
	await expect(registerButton).toBeEnabled();
	await expect(page.getByText("Passwords don't match")).toBeHidden();
});

test("'auth.register' mutation", async ({
	page,
	api,
	registerButton,
	fillValidFields,
	snapshotQueries,
	withLoader,
	verifyToastTexts,
	awaitCacheKey,
}) => {
	api.mockUtils.noAuthPage();
	api.mockFirst("receipts.getPaged", {
		items: [],
		cursor: -1,
		count: 0,
	});
	api.mockFirst("auth.register", () => {
		throw new TRPCError({
			code: "CONFLICT",
			message: `Mock "auth.register" error`,
		});
	});

	await page.navigate({ to: "/register" });
	await fillValidFields();
	await snapshotQueries(async () => {
		await registerButton.click();
		await awaitCacheKey("auth.register", { error: 1 });
		await verifyToastTexts(`Mock "auth.register" error`);
	});
	await page.expectUrl({ to: "/register" });

	const registerPause = api.createPause();
	await api.mockUtils.authPage();
	api.mockFirst("auth.register", async () => {
		await registerPause.promise;
		return { user: { id: "test", verified: true } };
	});
	const buttonWithLoader = withLoader(registerButton);
	await expect(buttonWithLoader).toBeHidden();
	await snapshotQueries(
		async () => {
			await registerButton.click();
			await verifyToastTexts("Registering..");
		},
		{ name: "loading" },
	);
	await expect(registerButton).toBeDisabled();
	await expect(buttonWithLoader).toBeVisible();
	const inputs = await page.locator("input").all();
	for (const input of inputs) {
		await expect(input).toBeDisabled();
	}

	await snapshotQueries(
		async () => {
			registerPause.resolve();
			await awaitCacheKey("auth.register");
			await verifyToastTexts("Register successful, redirecting..");
		},
		{
			blacklistKeys: "receipts.getPaged",
			skipQueries: true,
			name: "success",
		},
	);
	await page.expectUrl({ to: "/receipts" });
});
