import { TRPCError } from "@trpc/server";

import { fixedTime } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";
import { defaultGenerateDebts } from "~tests/frontend/generators/debts";

import { test } from "./utils";

test.describe("Accept all intentions button", () => {
	test("Button is invisible when there is no intentions", async ({
		page,
		mockDebts,
		acceptAllIntentionButton,
		awaitCacheKey,
	}) => {
		await mockDebts({
			generateDebtIntentions: (opts) =>
				defaultGenerateDebts({ ...opts, amount: 0 }),
		});
		await page.navigate({ to: "/debts/intentions" });
		await awaitCacheKey("debtIntentions.getAll");
		await expect(acceptAllIntentionButton).not.toBeAttached();
	});

	test("Button is invisible when there is just 1 intention", async ({
		page,
		mockDebts,
		acceptAllIntentionButton,
		awaitCacheKey,
	}) => {
		await mockDebts({
			generateDebtIntentions: (opts) =>
				defaultGenerateDebts({ ...opts, amount: 1 }),
		});
		await page.navigate({ to: "/debts/intentions" });
		await awaitCacheKey("debtIntentions.getAll");
		await expect(acceptAllIntentionButton).not.toBeAttached();
	});

	test("Accepting one debt blocks bulk acceptance but not other rows", async ({
		api,
		page,
		mockDebts,
		acceptButton,
		acceptAllIntentionButton,
		awaitCacheKey,
	}) => {
		await mockDebts({
			generateDebtIntentions: (opts) =>
				defaultGenerateDebts({ ...opts, amount: 2 }),
		});
		const pause = api.createPause();
		api.mockFirst("debtIntentions.accept", async () => {
			await pause.promise;
			throw new TRPCError({ code: "FORBIDDEN", message: "Please retry" });
		});
		await page.navigate({ to: "/debts/intentions" });
		try {
			await acceptButton.first().click();
			await awaitCacheKey("debtIntentions.accept", { pending: 1 });
			await expect(acceptAllIntentionButton).toBeDisabled();
			await expect(acceptButton.last()).toBeEnabled();
		} finally {
			pause.resolve();
		}
		await awaitCacheKey("debtIntentions.accept", { error: 1 });
		await expect(acceptAllIntentionButton).toBeEnabled();
	});

	test("'debtIntentions.accept' pending / error", async ({
		mockDebts,
		acceptAllIntentionButton,
		inboundDebtIntentionRow,
		awaitCacheKey,
		api,
		verifyToastTexts,
		snapshotQueries,
		page,
	}) => {
		const debtsAmount = 6;
		const rejectedDebtsAmount = 2;
		const { debtIntenions, debtPeer } = await mockDebts({
			generateDebtIntentions: (opts) =>
				defaultGenerateDebts({ ...opts, amount: debtsAmount }),
		});
		await page.navigate({ to: "/debts/intentions" });
		const acceptIntentionLaterPause = api.createPause();
		const rejectedDebtsIds = new Set(
			debtIntenions
				.filter((_, index) => index < rejectedDebtsAmount)
				.map((debt) => debt.id),
		);
		api.mockFirst("debtIntentions.accept", async ({ input }) => {
			if (!rejectedDebtsIds.has(input.id)) {
				return { updatedAt: fixedTime };
			}
			await acceptIntentionLaterPause.promise;
			throw new TRPCError({
				code: "FORBIDDEN",
				message: `Mock "debtIntentions.accept" error`,
			});
		});

		await snapshotQueries(
			async () => {
				await acceptAllIntentionButton.click();
				await awaitCacheKey("debtIntentions.accept", {
					success: debtsAmount - rejectedDebtsAmount,
					pending: rejectedDebtsAmount,
				});
				await expect(acceptAllIntentionButton).toBeDisabled();
				await expect(
					inboundDebtIntentionRow.getByRole("button", { disabled: false }),
				).toHaveCount(0);
				await verifyToastTexts([
					`Accepting ${debtsAmount} debts..`,
					`${debtsAmount - rejectedDebtsAmount} debts accepted successfully`,
				]);
			},
			{ name: "loading", blacklistKeys: "peers.get" },
		);

		await snapshotQueries(
			async () => {
				acceptIntentionLaterPause.resolve();
				await awaitCacheKey("debtIntentions.accept", {
					error: rejectedDebtsAmount,
				});
				await verifyToastTexts(
					'Error accepting 2 debts: Mock "debtIntentions.accept" error',
				);
				await page.expectUrl({ to: "/debts/intentions" });
			},
			{ name: "error" },
		);

		api.mockFirst("debtIntentions.accept", {
			updatedAt: fixedTime,
		});
		api.mockFirst("debts.getAllPeer", { items: [] });
		api.mockFirst("debts.getPeersPaged", {
			count: 1,
			cursor: 0,
			items: [debtPeer.id],
		});

		await snapshotQueries(
			async () => {
				await acceptAllIntentionButton.click();
				await verifyToastTexts(
					`${rejectedDebtsAmount} debts accepted successfully`,
				);
				await page.expectUrl({ to: "/debts" });
				await awaitCacheKey("debtIntentions.accept", { success: debtsAmount });
			},
			{
				name: "success",
				blacklistKeys: [
					"debts.getAll",
					"debts.getAllPeer",
					"debts.getPeersPaged",
					"userSettings.get",
				],
			},
		);
	});
});
