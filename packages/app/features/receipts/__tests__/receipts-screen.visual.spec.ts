import { TRPCError } from "@trpc/server";
import assert from "node:assert";

import { DEFAULT_LIMIT } from "~app/utils/validation";
import type { PeerId } from "~db/ids";
import { fixedTime } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";
import {
	defaultGenerateDebtsFromReceipt,
	ourDesynced,
	ourSynced,
	remapDebts,
	theirNonExistent,
	theirSynced,
} from "~tests/frontend/generators/debts";
import {
	defaultGenerateReceipt,
	defaultGenerateReceiptBase,
	defaultGenerateReceiptItems,
	defaultGenerateReceiptParticipants,
} from "~tests/frontend/generators/receipts";
import { onlyOn } from "~tests/frontend/tags";

import { test } from "./receipts-screen.utils";

test("Full screen", async ({
	mockReceipts,
	openReceiptsScreen,
	awaitCacheKey,
	expectScreenshotWithSchemes,
	faker,
}) => {
	const foreignOwnerId = faker.string.uuid() as PeerId;
	const names = [
		"Synced receipt",
		"Unsynced receipt",
		"Foreign desynced receipt",
		"Empty receipt",
	] as const;
	const { receipts, debts } = await mockReceipts({
		amount: 4,
		generateReceiptBase: (opts) => {
			const defaultReceiptBase = defaultGenerateReceiptBase(opts);
			return {
				...defaultReceiptBase,
				name: names[opts.index ?? -1] ?? defaultReceiptBase.name,
			};
		},
		generateDebts: (opts) => {
			if (opts.index === 2) {
				const [debt] = defaultGenerateDebtsFromReceipt({
					...opts,
					selfPeerId: foreignOwnerId,
				});
				assert.ok(debt);
				return remapDebts(
					ourDesynced,
					theirSynced,
				)([{ ...debt, peerId: foreignOwnerId }]);
			}
			const defaultDebtsFromReceipt = defaultGenerateDebtsFromReceipt(opts);
			if (opts.index === 0) {
				return remapDebts(ourSynced, theirSynced)(defaultDebtsFromReceipt);
			}
			if (opts.index === 1) {
				return remapDebts(
					ourDesynced,
					theirNonExistent,
				)(defaultDebtsFromReceipt);
			}
			return defaultDebtsFromReceipt;
		},
		generateReceipt: (opts) => {
			const defaultReceipt = defaultGenerateReceipt(opts);
			if (opts.index === 2) {
				const [debt] = opts.receiptDebts;
				assert.ok(debt);
				return {
					...defaultReceipt,
					ownerPeerId: foreignOwnerId,
					debts: {
						direction: "incoming",
						id: debt.id,
						hasMine: true,
						hasForeign: true,
					},
				};
			}
			return defaultReceipt;
		},
		generateReceiptParticipants: (opts) => {
			if (opts.index === 2) {
				return [
					{
						peerId: opts.selfPeerId,
						role: "editor" as const,
						createdAt: fixedTime,
					},
				];
			}
			return defaultGenerateReceiptParticipants(opts);
		},
		generateReceiptItems: (opts) =>
			opts.index === 3 ? [] : defaultGenerateReceiptItems(opts),
	});
	await openReceiptsScreen({ awaitReceipts: receipts.length });
	await awaitCacheKey("debts.get", debts.length);
	await expectScreenshotWithSchemes("full-screen");
});

test("Full screen with no receipts", async ({
	mockReceipts,
	openReceiptsScreen,
	awaitCacheKey,
	expectScreenshotWithSchemes,
}) => {
	await mockReceipts({ amount: 0 });
	await openReceiptsScreen();
	await awaitCacheKey("receipts.getPaged");
	await expectScreenshotWithSchemes("empty");
});

test("No results with filters", async ({
	page,
	mockReceipts,
	openReceiptsScreen,
	searchReceiptsInput,
	awaitCacheKey,
	expectScreenshotWithSchemes,
}) => {
	await mockReceipts();
	await openReceiptsScreen();

	const query = "non-existing-receipt";
	await searchReceiptsInput.fill(query);
	await awaitCacheKey("receipts.getPaged", {
		input: {
			limit: DEFAULT_LIMIT,
			orderBy: "date-desc",
			filters: { query },
			cursor: 0,
		},
	});
	await expect(page.getByText("No receipts under given filters")).toBeVisible();
	await expect(searchReceiptsInput).toBeFocused();
	await expectScreenshotWithSchemes("no-results");
});

test(
	"Ownership filter menu",
	onlyOn.mobile,
	async ({
		page,
		mockReceipts,
		openReceiptsScreen,
		filterButton,
		filterOption,
		expectScreenshotWithSchemes,
	}) => {
		const { receipts } = await mockReceipts();
		await openReceiptsScreen({ awaitReceipts: receipts.length });

		await filterButton.click();
		const others = filterOption("Owned by anybody but me");
		await expect(others).toBeInViewport({ ratio: 1 });
		await expectScreenshotWithSchemes("filter-menu", {
			overlay: page.getByRole("dialog", { name: "Filter receipts" }),
			shift: [140, 18],
		});
		await others.click();
		await page.expectUrl({
			to: "/receipts",
			search: { filters: { ownedByMe: false } },
		});
	},
);

// Keep this off Firefox: checkbox clicks fail there in CI.
test(
	"Remove confirm modal",
	onlyOn.middle,
	async ({
		mockReceipts,
		openReceiptsScreen,
		receiptCheckbox,
		removeReceiptsButton,
		modal,
		expectScreenshotWithSchemes,
	}) => {
		const { receipts } = await mockReceipts();
		await openReceiptsScreen({ awaitReceipts: receipts.length });

		await receiptCheckbox.nth(1).click();
		await receiptCheckbox.nth(2).click();
		await removeReceiptsButton.click();
		await expect(modal()).toBeVisible();
		await expectScreenshotWithSchemes("remove-confirm", { overlay: modal() });
	},
);

test("Loading state", async ({
	api,
	mockReceipts,
	openReceiptsScreen,
	searchReceiptsInput,
	skeleton,
	loader,
	expectScreenshotWithSchemes,
	suspendedOverlay,
	paginationBlock,
}) => {
	const { receipts } = await mockReceipts();
	await openReceiptsScreen({ awaitReceipts: receipts.length });

	const pause = api.createPause();
	api.mockFirst("receipts.getPaged", async ({ input, next }) => {
		if (input.filters?.query) {
			await pause.promise;
		}
		return next();
	});

	await searchReceiptsInput.fill("bread");
	await expect(suspendedOverlay.locator(skeleton).first()).toBeVisible();
	await expect(suspendedOverlay.locator(loader)).toBeVisible();
	await expect(searchReceiptsInput).toBeFocused();
	await expectScreenshotWithSchemes("loading", {
		locator: [suspendedOverlay, paginationBlock],
	});
	pause.resolve();
});

test(
	"Error state",
	onlyOn.mobile,
	async ({
		page,
		api,
		mockBase,
		expectScreenshotWithSchemes,
		errorMessage,
		awaitCacheKey,
		consoleManager,
	}) => {
		await mockBase();
		const mockErrorMessage = `Mock "getPaged" error`;
		api.mockFirst("receipts.getPaged", () => {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: mockErrorMessage,
			});
		});
		consoleManager.ignore(mockErrorMessage);

		await page.navigate({ to: "/receipts" });
		await awaitCacheKey("receipts.getPaged", { error: 1 });

		await expect(errorMessage(mockErrorMessage)).toBeVisible();
		await expectScreenshotWithSchemes("error");
	},
);
