import { TRPCError } from "@trpc/server";

import { expect, test } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

test("Empty card on error", async ({
	page,
	api,
	emptyCard,
	expectScreenshotWithSchemes,
}) => {
	api.mockUtils.noAuthPage();
	await page.navigate({ to: "/confirm-email" });
	await expect(emptyCard("Something went wrong")).toBeVisible();
	await expectScreenshotWithSchemes("empty");
});

test.describe("States", () => {
	test(
		"Error",
		onlyOn.mobile,
		async ({ page, api, faker, expectScreenshotWithSchemes, clearToasts }) => {
			api.mockUtils.noAuthPage();
			api.mockFirst("auth.confirmEmail", () => {
				throw new TRPCError({
					code: "BAD_REQUEST",
					message: "Mock 'auth.confirmEmail' error",
				});
			});
			const token = faker.string.uuid();
			await page.navigate({ to: "/confirm-email", search: { token } });
			await clearToasts(1, { filter: "Error" });
			await expectScreenshotWithSchemes("error");
		},
	);

	test(
		"Loading",
		onlyOn.mobile,
		async ({
			page,
			api,
			faker,
			loader,
			expectScreenshotWithSchemes,
			clearToasts,
		}) => {
			api.mockUtils.noAuthPage();
			const confirmPause = api.createPause();
			api.mockFirst("auth.confirmEmail", async ({ next }) => {
				await confirmPause.promise;
				return next();
			});
			const token = faker.string.uuid();
			await page.navigate({ to: "/confirm-email", search: { token } });
			await clearToasts();
			await expect(loader).toBeVisible();
			await expectScreenshotWithSchemes("loading");
		},
	);

	test("Success", async ({
		page,
		api,
		faker,
		expectScreenshotWithSchemes,
		clearToasts,
	}) => {
		api.mockUtils.noAuthPage();
		api.mockLast("receipts.getPaged", { count: 0, cursor: 0, items: [] });
		const confirmPause = api.createPause();
		api.mockFirst("auth.confirmEmail", async () => {
			await confirmPause.promise;
			return { email: faker.internet.email() };
		});
		const token = faker.string.uuid();
		await page.navigate({ to: "/confirm-email", search: { token } });
		await api.mockUtils.authPage();
		await clearToasts(1);
		confirmPause.resolve();
		await clearToasts(1);
		await expectScreenshotWithSchemes("success");
	});
});
