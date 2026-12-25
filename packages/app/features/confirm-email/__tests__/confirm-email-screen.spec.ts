import { TRPCError } from "@trpc/server";
import { stringifySetCookie } from "cookie";

import { AUTH_COOKIE } from "~app/utils/auth";
import { expect, test } from "~tests/frontend/fixtures";

test("On load without token", async ({ page, api, snapshotQueries }) => {
	api.mockUtils.noAuthPage();

	await snapshotQueries(() => page.navigate({ to: "/confirm-email" }));
	await expect(page).toHaveTitle("RA - Confirm email");
	await expect(page.getByRole("heading", { level: 2 })).toHaveText(
		"Something went wrong",
	);
	await expect(page.getByRole("heading", { level: 3 })).toHaveText(
		"Please verify you got confirm link right",
	);
});

test.describe("'auth.confirmEmail' mutation", () => {
	test("offers a reset link for accounts with a removed password", async ({
		api,
		page,
		faker,
	}) => {
		api.mockUtils.noAuthPage();
		api.mockFirst("auth.confirmEmail", () => {
			throw new TRPCError({ code: "PRECONDITION_FAILED" });
		});
		await page.navigate({
			to: "/confirm-email",
			search: { token: faker.string.uuid() },
		});
		await expect(
			page.getByText(/Your old password no longer works/),
		).toBeVisible();
		await page
			.getByRole("textbox", { name: "Email" })
			.fill("person@example.org");
		await expect(
			page.getByRole("button", { name: "Send email with a reset link" }),
		).toBeEnabled();
	});

	test("loading", async ({
		page,
		api,
		snapshotQueries,
		verifyToastTexts,
		faker,
		loader,
	}) => {
		api.mockUtils.noAuthPage();
		const token = faker.string.uuid();
		const confirmPause = api.createPause();
		api.mockFirst("auth.confirmEmail", async ({ next }) => {
			await confirmPause.promise;
			return next();
		});
		await snapshotQueries(
			async () => {
				await page.navigate({ to: "/confirm-email", search: { token } });
				await expect(loader).toBeVisible();
				await verifyToastTexts("Confirming email..");
			},
			{ name: "loading" },
		);
		await page.expectUrl({ to: "/confirm-email", search: { token } });
	});

	test("error", async ({
		page,
		api,
		snapshotQueries,
		verifyToastTexts,
		faker,
		errorMessage,
	}) => {
		api.mockUtils.noAuthPage();
		const token = faker.string.uuid();
		const rawErrorMessage = "Mock 'auth.confirmEmail' error";
		api.mockFirst("auth.confirmEmail", () => {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: rawErrorMessage,
			});
		});
		await snapshotQueries(
			async () => {
				await page.navigate({ to: "/confirm-email", search: { token } });
				await expect(errorMessage(rawErrorMessage)).toBeVisible();
				await verifyToastTexts(`Email confirmation failed: ${rawErrorMessage}`);
			},
			{ name: "error" },
		);
		await page.expectUrl({ to: "/confirm-email", search: { token } });
	});

	test("success", async ({
		page,
		api,
		snapshotQueries,
		verifyToastTexts,
		faker,
	}) => {
		api.mockUtils.noAuthPage();
		const token = faker.string.uuid();
		const confirmedEmail = faker.internet.email();
		api.mockFirst("auth.confirmEmail", { email: confirmedEmail });
		api.mockLast("receipts.getPaged", { count: 0, cursor: 0, items: [] });
		await snapshotQueries(
			async () => {
				await page.navigate({ to: "/confirm-email", search: { token } });
				await api.mockUtils.authPage();
				await verifyToastTexts(`Email "${confirmedEmail}" confirmed!`);
			},
			{ name: "success", blacklistKeys: ["receipts.getPaged"] },
		);
		await expect(page.getByRole("heading", { level: 3 })).toHaveText(
			confirmedEmail,
		);
		await expect(page.getByRole("heading", { level: 4 })).toHaveText(
			"Email verification successful!",
		);
		await page.expectUrl({ to: "/confirm-email", search: { token } });
	});
});

test("Navigating back to the home page", async ({ page, api, faker }) => {
	const { unmockUser } = api.mockUtils.noAuthPage();
	const confirmEmailPause = api.createPause();
	api.mockFirst("auth.confirmEmail", async ({ headers }) => {
		await confirmEmailPause.promise;
		headers.set(
			"set-cookie",
			stringifySetCookie({
				name: AUTH_COOKIE,
				value: faker.string.uuid(),
				path: "/",
			}),
		);
		return { email: faker.internet.email() };
	});
	const token = faker.string.uuid();
	await page.navigate({ to: "/confirm-email", search: { token } });
	await api.mockUtils.authPage();
	unmockUser();
	api.mockFirst("receipts.getPaged", { items: [], count: 0, cursor: 0 });
	confirmEmailPause.resolve();
	await page.getByRole("link", { name: "To home page" }).click();
	await page.expectUrl({ to: "/receipts" });
	await expect(
		page.getByRole("heading", { name: "No receipts under given filters" }),
	).toBeVisible();
});
