import { TRPCError } from "@trpc/server";
import assert from "node:assert";

import { getItemTotal } from "~app/utils/receipt-item";
import { DEFAULT_LIMIT, LIMITS } from "~app/utils/validation";
import type { PeerId } from "~db/ids";
import { expect } from "~tests/frontend/fixtures";
import { defaultGenerateDebtsFromReceipt } from "~tests/frontend/generators/debts";
import type {
	GenerateReceipt,
	GenerateReceiptBase,
} from "~tests/frontend/generators/receipts";
import {
	defaultGenerateReceipt,
	defaultGenerateReceiptBase,
	defaultGenerateReceiptItems,
	defaultGenerateReceiptItemsWithConsumers,
} from "~tests/frontend/generators/receipts";
import { generateAmount } from "~tests/frontend/generators/utils";
import { formatBrowserCurrency } from "~tests/frontend/utils/format-currency";

import { test } from "./receipts-screen.utils";

const foreignFirst: GenerateReceipt = (opts) => {
	const receipt = defaultGenerateReceipt(opts);
	if (opts.index !== 0) {
		return receipt;
	}
	const [owner] = opts.peers;
	assert.ok(owner);
	return {
		...receipt,
		ownerPeerId: owner.id,
		participants: receipt.participants.map((participant) => ({
			...participant,
			role: participant.peerId === owner.id ? "owner" : "editor",
		})),
		debts: {
			direction: "incoming",
			id: undefined,
			hasMine: false,
			hasForeign: false,
		},
	};
};

const lunchReceipts =
	(count: number): GenerateReceiptBase =>
	(opts) => {
		const index = opts.index ?? 0;
		return {
			...defaultGenerateReceiptBase(opts),
			name: `${index < count ? "Lunch" : "Dinner"} ${index}`,
		};
	};

test.describe("On load", () => {
	test("with receipts", async ({
		page,
		mockReceipts,
		openReceiptsScreen,
		snapshotQueries,
		receiptPreviewNamed,
		removeReceiptsButton,
	}) => {
		const { receipts } = await mockReceipts();
		await snapshotQueries(
			async () => {
				await openReceiptsScreen({ awaitReceipts: receipts.length });

				await expect(page).toHaveTitle("RA - Receipts");
				await expect(page.getByRole("heading", { level: 1 })).toHaveText(
					"Receipts",
				);
				await expect(page.getByText("Name", { exact: true })).toBeVisible();
				await expect(page.getByText("Sum", { exact: true })).toBeVisible();
				for (const receipt of receipts) {
					await expect(receiptPreviewNamed(receipt.name)).toBeVisible();
				}
				await expect(removeReceiptsButton).toBeDisabled();
				expect(await page.pageErrors()).toEqual([]);
			},
			{ blacklistKeys: ["peers.get", "peers.getForeign"] },
		);
	});

	test("with no receipts", async ({
		page,
		mockReceipts,
		openReceiptsScreen,
		emptyCard,
		snapshotQueries,
	}) => {
		await mockReceipts({ amount: 0 });
		await snapshotQueries(async () => {
			await openReceiptsScreen();
		});
		await emptyCard("You have no receipts")
			.getByRole("link", { name: "Add receipt" })
			.click();
		await page.expectUrl({ to: "/receipts/add" });
	});
});

test.describe("Header aside", () => {
	test("Add receipt button navigates", async ({
		page,
		mockReceipts,
		openReceiptsScreen,
		addReceiptButton,
	}) => {
		await mockReceipts();
		await openReceiptsScreen();

		await addReceiptButton.click();
		await page.expectUrl({ to: "/receipts/add" });
	});
});

test.describe("Sorting and filters", () => {
	test("Filter menu opens directly on the ownership options", async ({
		mockReceipts,
		openReceiptsScreen,
		filterButton,
		filterOption,
	}) => {
		await mockReceipts();
		await openReceiptsScreen();

		await filterButton.press("ArrowDown");
		await expect(filterOption("Owned by anybody")).toBeChecked();
		await expect(filterOption("Owned by me")).toBeVisible();
		await expect(filterOption("Owned by anybody but me")).toBeVisible();
		await expect(filterOption("Newest first")).toHaveCount(0);
		await expect(filterOption("Oldest first")).toHaveCount(0);
	});

	test("Name header sorts by issue date without changing the page or filters", async ({
		page,
		icon,
		mockReceipts,
		sortToggleButton,
		filterButton,
		filterOption,
		awaitCacheKey,
	}) => {
		await mockReceipts({ amount: 25, generateReceiptBase: lunchReceipts(14) });
		const filters = { ownedByMe: true, query: "Lunch" };
		const search = { filters, offset: DEFAULT_LIMIT };
		await page.navigate({ to: "/receipts", search });
		await sortToggleButton.click();
		await page.expectUrl({
			to: "/receipts",
			search: { ...search, sort: "date-asc" },
		});
		await awaitCacheKey("receipts.getPaged", {
			input: {
				cursor: DEFAULT_LIMIT,
				limit: DEFAULT_LIMIT,
				orderBy: "date-asc",
				filters,
			},
		});
		await expect(sortToggleButton.locator(icon("sort-up"))).toBeVisible();
		await filterButton.click();
		await expect(filterOption("Owned by me")).toBeChecked();
	});

	test("Sort toggle refetches with reversed order", async ({
		mockReceipts,
		openReceiptsScreen,
		sortToggleButton,
		awaitCacheKey,
		snapshotQueries,
	}) => {
		await mockReceipts();
		await openReceiptsScreen();

		await expect(sortToggleButton).toHaveAccessibleName(
			"Name Issued on: Newest first",
		);

		await snapshotQueries(
			async () => {
				await sortToggleButton.click();
				await awaitCacheKey("receipts.getPaged", {
					input: {
						limit: DEFAULT_LIMIT,
						orderBy: "date-asc",
						filters: {},
						cursor: 0,
					},
				});
			},
			{ name: "oldest-first" },
		);
		await expect(sortToggleButton).toHaveAccessibleName(
			"Name Issued on: Oldest first",
		);

		await snapshotQueries(
			async () => {
				await sortToggleButton.click();
				await awaitCacheKey("receipts.getPaged", {
					input: {
						limit: DEFAULT_LIMIT,
						orderBy: "date-desc",
						filters: {},
						cursor: 0,
					},
				});
			},
			{ name: "newest-first" },
		);
		await expect(sortToggleButton).toHaveAccessibleName(
			"Name Issued on: Newest first",
		);
	});

	test("Ownership filter shows only own or foreign receipts", async ({
		mockReceipts,
		openReceiptsScreen,
		filterButton,
		filterOption,
		awaitCacheKey,
		snapshotQueries,
		faker,
		receiptPreviewNamed,
	}) => {
		const foreignOwnerId = faker.string.uuid() as PeerId;
		const { receipts } = await mockReceipts({
			amount: 3,
			generateReceipt: (opts) => {
				const defaultReceipt = defaultGenerateReceipt(opts);
				if (opts.index === 0) {
					return {
						...defaultReceipt,
						ownerPeerId: foreignOwnerId,
					};
				}
				return defaultReceipt;
			},
		});
		const [foreignReceipt, ...ownReceipts] = receipts;
		assert.ok(foreignReceipt);
		await openReceiptsScreen({ awaitReceipts: receipts.length });

		await filterButton.click();
		await snapshotQueries(
			async () => {
				await filterOption("Owned by me").click();
				await awaitCacheKey("receipts.getPaged", {
					input: {
						limit: DEFAULT_LIMIT,
						orderBy: "date-desc",
						filters: { ownedByMe: true },
						cursor: 0,
					},
				});
			},
			{ name: "owned-by-me" },
		);
		await expect(filterOption("Owned by me")).toBeHidden();
		assert.ok(ownReceipts.length !== 0);
		for (const receipt of ownReceipts) {
			await expect(receiptPreviewNamed(receipt.name)).toBeVisible();
		}
		await expect(receiptPreviewNamed(foreignReceipt.name)).toBeHidden();

		await filterButton.click();
		await expect(filterOption("Owned by me")).toBeChecked();
		await snapshotQueries(
			async () => {
				await filterOption("Owned by anybody but me").click();
				await awaitCacheKey("receipts.getPaged", {
					input: {
						limit: 10,
						orderBy: "date-desc",
						filters: { ownedByMe: false },
						cursor: 0,
					},
				});
			},
			{ name: "owned-not-by-me" },
		);
		await expect(filterOption("Owned by anybody but me")).toBeHidden();
		await expect(receiptPreviewNamed(foreignReceipt.name)).toBeVisible();
		for (const receipt of ownReceipts) {
			await expect(receiptPreviewNamed(receipt.name)).toBeHidden();
		}
	});

	test("Shortening a search restores receipts without erasing the draft", async ({
		page,
		mockReceipts,
		openReceiptsScreen,
		searchReceiptsInput,
		receiptPreview,
	}) => {
		await page.clock.install();
		await mockReceipts({ amount: 4, generateReceiptBase: lunchReceipts(4) });
		await openReceiptsScreen({ awaitReceipts: 4 });
		await searchReceiptsInput.fill("Zzz");
		await page.clock.fastForward(1100);
		await expect(
			page.getByText("No receipts under given filters"),
		).toBeVisible();

		await searchReceiptsInput.fill("Zz");
		await page.clock.fastForward(1100);
		await expect(receiptPreview).toHaveCount(4);
		await expect(searchReceiptsInput).toHaveValue("Zz");

		await page.goBack();
		await expect(searchReceiptsInput).toHaveValue("Zzz");
		await searchReceiptsInput.fill("Z");
		await page.goForward();
		await expect(searchReceiptsInput).toHaveValue("");
	});

	test("Clearing search keeps ownership and Back cancels pending edits", async ({
		page,
		mockReceipts,
		searchReceiptsInput,
		receiptPreview,
	}) => {
		await page.clock.install();
		const { receipts } = await mockReceipts();
		const [first] = receipts;
		assert.ok(first);
		const search = { filters: { ownedByMe: true, query: first.name } };
		await page.navigate({ to: "/receipts", search });
		await expect(receiptPreview).toHaveCount(1);
		await searchReceiptsInput.clear();
		await page.clock.fastForward(1000);
		await page.expectUrl({
			to: "/receipts",
			search: { filters: { ownedByMe: true } },
		});
		await expect(receiptPreview).toHaveCount(receipts.length);

		await searchReceiptsInput.fill("pending");
		await expect(searchReceiptsInput).toHaveValue("pending");
		await page.goBack();
		await expect(searchReceiptsInput).toHaveValue(first.name);
		await page.clock.runFor(1100);
		await page.expectUrl({ to: "/receipts", search });
		await expect(receiptPreview).toHaveCount(1);
		await page.goForward();
		await expect(searchReceiptsInput).toHaveValue("");
	});

	test("Clearing an unmatched search preserves the ownership filter", async ({
		page,
		mockReceipts,
		paginationBlock,
		searchReceiptsInput,
		receiptPreview,
	}) => {
		const { receipts } = await mockReceipts();
		const [first] = receipts;
		assert.ok(first);
		await page.navigate({
			to: "/receipts",
			search: { filters: { ownedByMe: true, query: first.name } },
		});
		await expect(receiptPreview).toHaveCount(1);

		const query = "non-existing-receipt";
		await searchReceiptsInput.fill(query);
		await expect(
			page.getByText("No receipts under given filters"),
		).toBeVisible();
		await expect(searchReceiptsInput).toHaveValue(query);
		await paginationBlock.getByRole("button", { name: "Clear input" }).click();
		await page.expectUrl({
			to: "/receipts",
			search: { filters: { ownedByMe: true } },
		});
		await expect(receiptPreview).toHaveCount(receipts.length);
	});

	test("An ownership filter with no matches can be reset", async ({
		page,
		mockReceipts,
		filterButton,
		filterOption,
		receiptPreview,
	}) => {
		const { receipts } = await mockReceipts();
		await page.navigate({
			to: "/receipts",
			search: { filters: { ownedByMe: false } },
		});
		await expect(
			page.getByText("No receipts under given filters"),
		).toBeVisible();
		await filterButton.click();
		await expect(filterOption("Owned by anybody but me")).toBeChecked();
		await filterOption("Owned by anybody").click();
		await page.expectUrl({ to: "/receipts" });
		await expect(receiptPreview).toHaveCount(receipts.length);
	});

	test("Search filters receipts by name", async ({
		mockReceipts,
		openReceiptsScreen,
		searchReceiptsInput,
		awaitCacheKey,
		snapshotQueries,
		faker,
		receiptPreviewNamed,
	}) => {
		const names = generateAmount(faker, { min: 5, max: 10 }, () =>
			faker.commerce.productName(),
		);
		assert.ok(names[0]);
		const [query] = names[0].split(" ");
		assert.ok(query);
		const { receipts } = await mockReceipts({
			amount: 3,
			generateReceiptBase: (opts) => {
				const defaultReceiptBase = defaultGenerateReceiptBase(opts);
				return {
					...defaultReceiptBase,
					name: names[opts.index ?? -1] ?? "Unexpected",
				};
			},
		});
		await openReceiptsScreen({ awaitReceipts: receipts.length });

		await snapshotQueries(
			async () => {
				await searchReceiptsInput.fill("bread");
				await awaitCacheKey("receipts.getPaged", {
					input: {
						limit: DEFAULT_LIMIT,
						orderBy: "date-desc",
						filters: { query: "bread" },
						cursor: 0,
					},
				});
			},
			{ blacklistKeys: ["peers.get", "peers.getForeign"] },
		);
		const visibleNames = names.filter((name) =>
			name.toLowerCase().includes(query),
		);
		for (const visibleName of visibleNames) {
			await expect(receiptPreviewNamed(visibleName)).toBeVisible();
		}
		for (const invisibleName of names.filter(
			(name) => !visibleNames.includes(name),
		)) {
			await expect(receiptPreviewNamed(invisibleName)).toBeHidden();
		}
	});

	test("A search with no matches can be edited to show receipts", async ({
		page,
		mockReceipts,
		openReceiptsScreen,
		searchReceiptsInput,
		receiptPreviewNamed,
		removeReceiptsButton,
	}) => {
		const { receipts } = await mockReceipts();
		const [first] = receipts;
		assert.ok(first);
		await openReceiptsScreen();

		const query = "non-existing-receipt";
		await searchReceiptsInput.fill(query);
		const noResults = page.getByText("No receipts under given filters");
		await expect(noResults).toBeVisible();
		await expect(searchReceiptsInput).toHaveValue(query);
		await expect(removeReceiptsButton).toBeHidden();

		await searchReceiptsInput.fill(first.name);
		await expect(receiptPreviewNamed(first.name)).toBeVisible();
		await expect(noResults).toBeHidden();
	});
});

test.describe("Pagination", () => {
	test("A one-character draft resets the page and keeps ownership", async ({
		page,
		mockReceipts,
		searchReceiptsInput,
		receiptPreview,
	}) => {
		await page.clock.install();
		await mockReceipts({ amount: 15, generateReceiptBase: lunchReceipts(14) });
		await page.navigate({
			to: "/receipts",
			search: {
				filters: { ownedByMe: true, query: "Lunch" },
				offset: DEFAULT_LIMIT,
			},
		});
		await expect(receiptPreview).toHaveCount(4);
		await searchReceiptsInput.fill("L");
		await page.clock.fastForward(1100);
		await page.expectUrl({
			to: "/receipts",
			search: { filters: { ownedByMe: true } },
		});
		await expect(receiptPreview.first()).toContainText("Lunch 0");
		await expect(searchReceiptsInput).toHaveValue("L");
	});

	test("Search starts on the first page and history restores the previous page", async ({
		page,
		mockReceipts,
		openReceiptsScreen,
		paginationBlock,
		searchReceiptsInput,
		receiptPreview,
	}) => {
		await mockReceipts({ amount: 25, generateReceiptBase: lunchReceipts(14) });
		await openReceiptsScreen({ awaitReceipts: DEFAULT_LIMIT });
		await paginationBlock
			.getByRole("button", { name: "2", exact: true })
			.click();
		await expect(receiptPreview.first()).toContainText("Lunch 10");

		await searchReceiptsInput.fill("Lunch");
		const search = { filters: { query: "Lunch" } };
		await page.expectUrl({ to: "/receipts", search });
		await expect(receiptPreview.first()).toContainText("Lunch 0");
		await expect(receiptPreview).toHaveCount(DEFAULT_LIMIT);

		await page.goBack();
		await page.expectUrl({
			to: "/receipts",
			search: { offset: DEFAULT_LIMIT },
		});
		await expect(searchReceiptsInput).toHaveValue("");
		await expect(receiptPreview.first()).toContainText("Lunch 10");
		await page.goForward();
		await page.expectUrl({ to: "/receipts", search });
		await expect(searchReceiptsInput).toHaveValue("Lunch");
		await expect(receiptPreview.first()).toContainText("Lunch 0");
	});

	test("Search keeps focus when pagination disappears and returns", async ({
		mockReceipts,
		openReceiptsScreen,
		paginationBlock,
		searchReceiptsInput,
		receiptPreview,
	}) => {
		await mockReceipts({ amount: 25, generateReceiptBase: lunchReceipts(5) });
		await openReceiptsScreen({ awaitReceipts: DEFAULT_LIMIT });
		const secondPage = paginationBlock.getByRole("button", {
			name: "2",
			exact: true,
		});
		await expect(secondPage).toBeVisible();
		await searchReceiptsInput.fill("Lun");
		await expect(receiptPreview).toHaveCount(5);
		await expect(secondPage).toBeHidden();
		await expect(searchReceiptsInput).toBeFocused();

		await searchReceiptsInput.clear();
		await expect(secondPage).toBeVisible();
		await expect(searchReceiptsInput).toBeFocused();
	});

	test("Changing ownership resets the page and preserves the search", async ({
		page,
		mockReceipts,
		filterButton,
		filterOption,
		receiptPreview,
		awaitCacheKey,
	}) => {
		await mockReceipts({ amount: 25, generateReceiptBase: lunchReceipts(14) });
		const search = { filters: { query: "Lunch" }, offset: DEFAULT_LIMIT };
		await page.navigate({ to: "/receipts", search });
		await expect(receiptPreview).toHaveCount(4);
		await filterButton.click();
		await filterOption("Owned by anybody but me").click();
		await awaitCacheKey("receipts.getPaged", {
			input: {
				limit: DEFAULT_LIMIT,
				orderBy: "date-desc",
				filters: { ownedByMe: false, query: "Lunch" },
				cursor: 0,
			},
		});
		await expect(receiptPreview).toHaveCount(0);
		await page.goBack();
		await expect(receiptPreview).toHaveCount(4);
		await page.expectUrl({ to: "/receipts", search });
	});

	test("Pagination is visible when there are many receipts", async ({
		mockPagedReceipts,
		openReceiptsScreen,
		paginationBlock,
	}) => {
		await mockPagedReceipts();
		await openReceiptsScreen({ awaitReceipts: DEFAULT_LIMIT });
		await expect(paginationBlock).toBeVisible();
	});

	test("An out-of-range offset redirects to the last page", async ({
		page,
		mockPagedReceipts,
		receiptPreview,
		paginationBlock,
	}) => {
		await mockPagedReceipts();
		await page.navigate({ to: "/receipts", search: { offset: 50 } });
		await page.expectUrl({ to: "/receipts", search: { offset: 20 } });
		await expect(receiptPreview).toHaveCount(5);
		await paginationBlock
			.getByRole("button", { name: "2", exact: true })
			.click();
		await page.expectUrl({ to: "/receipts", search: { offset: 10 } });
		await expect(receiptPreview).toHaveCount(10);
	});

	test("Loading state shows spinner on page change", async ({
		api,
		mockPagedReceipts,
		openReceiptsScreen,
		receiptCheckbox,
		removeReceiptsButton,
		paginationBlock,
		loader,
		awaitCacheKey,
		snapshotQueries,
	}) => {
		await mockPagedReceipts();
		const secondPageInput = {
			limit: DEFAULT_LIMIT,
			orderBy: "date-desc",
			filters: {},
			cursor: DEFAULT_LIMIT,
		} as const;

		await openReceiptsScreen({ awaitReceipts: DEFAULT_LIMIT });
		await expect(paginationBlock).toBeVisible();
		await receiptCheckbox.first().check();
		await expect(removeReceiptsButton).toBeEnabled();

		const pause = api.createPause();
		api.mockFirst("receipts.getPaged", async ({ next }) => {
			await pause.promise;
			return next();
		});

		await snapshotQueries(
			async () => {
				await paginationBlock
					.getByRole("button", { name: "2", exact: true })
					.click();
				await awaitCacheKey("receipts.getPaged", {
					input: secondPageInput,
					pending: 1,
				});
				await expect(loader).toBeVisible();
				await expect(removeReceiptsButton).toBeDisabled();
				await expect(paginationBlock.getByRole("checkbox")).toBeDisabled();
				pause.resolve();
				await awaitCacheKey("receipts.getPaged", {
					input: secondPageInput,
					success: 1,
				});
				await expect(loader).toBeHidden();
				await expect(paginationBlock.getByRole("checkbox")).toBeEnabled();
				await expect(removeReceiptsButton).toBeDisabled();
			},
			{ name: "page-2", blacklistKeys: ["peers.get", "peers.getForeign"] },
		);
	});

	test("Limit change refetches with new limit", async ({
		page,
		mockPagedReceipts,
		openReceiptsScreen,
		paginationBlock,
		awaitCacheKey,
		snapshotQueries,
		receiptPreviewNamed,
	}) => {
		const { receipts } = await mockPagedReceipts();
		const firstReceipt = receipts.at(0);
		const lastReceipt = receipts.at(-1);
		assert.ok(firstReceipt);
		assert.ok(lastReceipt);
		await openReceiptsScreen({ awaitReceipts: DEFAULT_LIMIT });
		await expect(paginationBlock).toBeVisible();
		const firstReceiptPreview = receiptPreviewNamed(firstReceipt.name);
		await expect(firstReceiptPreview).toBeVisible();
		const lastReceiptPreview = receiptPreviewNamed(lastReceipt.name);
		await expect(lastReceiptPreview).toBeHidden();

		const limitSelect = page.getByRole("button", { name: "Items per page" });
		await limitSelect.click();
		await snapshotQueries(
			async () => {
				const [, secondLimit] = LIMITS;
				assert.ok(secondLimit);
				await page
					.getByRole("option", { name: secondLimit.toString(), exact: true })
					.click();
				await awaitCacheKey("receipts.getPaged", {
					input: {
						limit: secondLimit,
						orderBy: "date-desc",
						filters: {},
						cursor: 0,
					},
				});
			},
			{ blacklistKeys: ["peers.get", "peers.getForeign", "receipts.get"] },
		);
		await expect(lastReceiptPreview).toBeVisible();
	});
});

test.describe("Selection and removal", () => {
	test("Remove button is disabled without selection", async ({
		mockReceipts,
		openReceiptsScreen,
		removeReceiptsButton,
	}) => {
		await mockReceipts();
		await openReceiptsScreen();
		await expect(removeReceiptsButton).toBeDisabled();
	});

	test("Select all and remove skip receipts owned by others", async ({
		api,
		mockReceipts,
		openReceiptsScreen,
		receiptPreviewNamed,
		paginationBlock,
		removeReceiptsButton,
		awaitCacheKey,
	}) => {
		const { receipts } = await mockReceipts({
			amount: 2,
			generateReceipt: foreignFirst,
		});
		const [foreign, owned] = receipts;
		assert.ok(foreign && owned);
		await openReceiptsScreen({ awaitReceipts: receipts.length });
		const foreignCheckbox = receiptPreviewNamed(foreign.name).getByRole(
			"checkbox",
		);
		const ownedCheckbox = receiptPreviewNamed(owned.name).getByRole("checkbox");
		await expect(foreignCheckbox).toBeDisabled();
		const selectAll = paginationBlock.getByTestId("checkbox");
		await selectAll.click();
		await expect(ownedCheckbox).toBeChecked();
		await expect(foreignCheckbox).not.toBeChecked();

		api.mockFirst("receipts.remove", undefined);
		api.mockFirst("receipts.getPaged", {
			count: 1,
			cursor: 0,
			items: [{ id: foreign.id, highlights: [], matchedItems: [] }],
		});
		await removeReceiptsButton.click();
		await awaitCacheKey("receipts.remove", {
			input: { id: owned.id },
			success: 1,
		});
		await expect(receiptPreviewNamed(owned.name)).not.toBeAttached();
		await expect(foreignCheckbox).toBeDisabled();
		await expect(selectAll).not.toBeAttached();
		await expect(removeReceiptsButton).not.toBeAttached();
		const actions = await api.getActions();
		expect(actions.filter(([, key]) => key === "receipts.remove")).toHaveLength(
			1,
		);
	});

	test("Select-all checkbox toggles all receipts", async ({
		mockReceipts,
		openReceiptsScreen,
		paginationBlock,
		removeReceiptsButton,
		receiptCheckbox,
	}) => {
		const { receipts } = await mockReceipts();
		await openReceiptsScreen({ awaitReceipts: receipts.length });

		const selectAll = paginationBlock.getByTestId("checkbox");
		await selectAll.click();
		for (const [index] of receipts.entries()) {
			await expect(receiptCheckbox.nth(index)).toBeChecked();
		}
		await expect(removeReceiptsButton).toBeEnabled();

		await selectAll.click();
		for (const [index] of receipts.entries()) {
			await expect(receiptCheckbox.nth(index)).not.toBeChecked();
		}
		await expect(removeReceiptsButton).toBeDisabled();
	});

	test("Select-all and removal reflect only the visible page", async ({
		mockReceipts,
		openReceiptsScreen,
		paginationBlock,
		removeReceiptsButton,
		receiptCheckbox,
	}) => {
		await mockReceipts({ amount: DEFAULT_LIMIT * 2 });
		await openReceiptsScreen({ awaitReceipts: DEFAULT_LIMIT });
		const selectAll = paginationBlock.getByTestId("checkbox");
		await selectAll.click();
		await expect(selectAll).toBeChecked();
		await paginationBlock
			.getByRole("button", { name: "2", exact: true })
			.click();
		await expect(selectAll).not.toBeChecked();
		await expect(removeReceiptsButton).toBeDisabled();
		await selectAll.click();
		await expect(receiptCheckbox.first()).toBeChecked();
		await selectAll.click();
		await expect(removeReceiptsButton).toBeDisabled();
		await paginationBlock
			.getByRole("button", { name: "1", exact: true })
			.click();
		await expect(selectAll).toBeChecked();
		await expect(receiptCheckbox.first()).toBeChecked();
	});

	test("Selection follows receipt IDs and bulk actions only affect the visible page", async ({
		mockPagedReceipts,
		openReceiptsScreen,
		paginationBlock,
		receiptCheckbox,
		receiptPreviewNamed,
		removeReceiptsButton,
	}) => {
		const { receipts } = await mockPagedReceipts();
		const [first] = receipts;
		const next = receipts[DEFAULT_LIMIT];
		assert.ok(first && next);
		await openReceiptsScreen({ awaitReceipts: DEFAULT_LIMIT });
		const selectAll = paginationBlock.getByTestId("checkbox");
		await receiptCheckbox.first().click();
		await expect(paginationBlock.getByRole("checkbox")).toBeChecked({
			indeterminate: true,
		});

		await paginationBlock
			.getByRole("button", { name: "2", exact: true })
			.click();
		await expect(receiptPreviewNamed(next.name)).toBeVisible();
		await expect(selectAll).not.toBeChecked();
		await expect(removeReceiptsButton).toBeDisabled();
		await selectAll.click();
		await expect(receiptCheckbox.last()).toBeChecked();
		await selectAll.click();
		await expect(removeReceiptsButton).toBeDisabled();

		await paginationBlock
			.getByRole("button", { name: "1", exact: true })
			.click();
		await expect(receiptPreviewNamed(first.name)).toBeVisible();
		await expect(receiptCheckbox.first()).toBeChecked();
		await expect(receiptCheckbox.nth(1)).not.toBeChecked();
		await expect(removeReceiptsButton).toBeEnabled();
	});

	test("Single receipt is removed without confirm", async ({
		api,
		mockReceipts,
		openReceiptsScreen,
		receiptCheckbox,
		removeReceiptsButton,
		modal,
		toast,
		verifyToastTexts,
		awaitCacheKey,
		snapshotQueries,
		receiptPreviewNamed,
	}) => {
		const { receipts } = await mockReceipts();
		const [firstReceipt, ...restReceipts] = receipts;
		assert.ok(firstReceipt);
		await openReceiptsScreen({ awaitReceipts: receipts.length });

		await receiptCheckbox.first().click();
		await expect(removeReceiptsButton).toBeEnabled();

		const pause = api.createPause();
		api.mockFirst("receipts.remove", async ({ input }) => {
			await pause.promise;
			const index = receipts.findIndex(({ id }) => id === input.id);
			if (index !== -1) {
				receipts.splice(index, 1);
			}
		});

		await snapshotQueries(
			async () => {
				await removeReceiptsButton.click();
				await expect(toast).toBeVisible();
				await expect(modal()).toBeHidden();
				await awaitCacheKey("receipts.remove", { pending: 1 });
				await expect(receiptCheckbox.first()).toBeDisabled();
				await expect(removeReceiptsButton).toBeDisabled();
				await verifyToastTexts("Removing receipt..");
				pause.resolve();
				await awaitCacheKey("receipts.remove", { success: 1 });
				await verifyToastTexts("Receipt removed");
			},
			{ blacklistKeys: ["peers.get", "peers.getForeign"] },
		);
		await expect(receiptPreviewNamed(firstReceipt.name)).toBeHidden();
		for (const receipt of restReceipts) {
			await expect(receiptPreviewNamed(receipt.name)).toBeVisible();
		}
	});

	test("Multiple receipts are removed with confirm", async ({
		api,
		mockReceipts,
		openReceiptsScreen,
		receiptCheckbox,
		removeReceiptsButton,
		modal,
		verifyToastTexts,
		awaitCacheKey,
		snapshotQueries,
		receiptPreviewNamed,
	}) => {
		const { receipts } = await mockReceipts();
		const [firstReceipt, secondReceipt] = receipts;
		assert.ok(firstReceipt);
		assert.ok(secondReceipt);
		await openReceiptsScreen({ awaitReceipts: receipts.length });

		await receiptCheckbox.nth(0).click();
		await receiptCheckbox.nth(1).click();

		await removeReceiptsButton.click();
		await expect(modal()).toBeVisible();
		await expect(modal().getByText("Are you sure?")).toBeVisible();
		const yesButton = modal().getByRole("button", { name: "Yes" });
		const noButton = modal().getByRole("button", { name: "No" });

		await noButton.click();
		await expect(modal()).toBeHidden();
		await expect(receiptPreviewNamed(firstReceipt.name)).toBeVisible();

		const pause = api.createPause();
		api.mockFirst("receipts.remove", async ({ input }) => {
			await pause.promise;
			const index = receipts.findIndex(({ id }) => id === input.id);
			if (index !== -1) {
				receipts.splice(index, 1);
			}
		});
		await snapshotQueries(
			async () => {
				await removeReceiptsButton.click();
				await yesButton.click();
				await awaitCacheKey("receipts.remove", { pending: 2 });
				await verifyToastTexts("Removing 2 receipts..");
				pause.resolve();
				await awaitCacheKey("receipts.remove", { success: 2 });
				await verifyToastTexts("2 receipts removed");
			},
			{ blacklistKeys: ["peers.get", "peers.getForeign"] },
		);
		await expect(receiptPreviewNamed(firstReceipt.name)).toBeHidden();
		await expect(receiptPreviewNamed(secondReceipt.name)).toBeHidden();
		await expect(removeReceiptsButton).toBeDisabled();
	});

	test("Removal waits for the first request when the last one finishes early", async ({
		api,
		mockReceipts,
		openReceiptsScreen,
		receiptCheckbox,
		removeReceiptsButton,
		modal,
		awaitCacheKey,
		verifyToastTexts,
	}) => {
		const { receipts } = await mockReceipts();
		const [first] = receipts;
		assert.ok(first);
		await openReceiptsScreen({ awaitReceipts: receipts.length });
		const pause = api.createPause();
		api.mockFirst("receipts.remove", async ({ input }) => {
			if (input.id === first.id) {
				await pause.promise;
				throw new TRPCError({ code: "FORBIDDEN", message: "Cannot remove" });
			}
			receipts.splice(1, 1);
		});

		await receiptCheckbox.nth(0).click();
		await receiptCheckbox.nth(1).click();
		await removeReceiptsButton.click();
		await modal().getByRole("button", { name: "Yes" }).click();
		await awaitCacheKey("receipts.remove", { pending: 1, success: 1 });
		await verifyToastTexts(["Removing 2 receipts..", "Receipt removed"]);
		await expect(removeReceiptsButton).toBeDisabled();

		pause.resolve();
		await awaitCacheKey("receipts.remove", { error: 1 });
		await verifyToastTexts("Cannot remove");
		await expect(receiptCheckbox.first()).toBeChecked();
		await expect(removeReceiptsButton).toBeEnabled();
	});

	test("'receipts.remove' error shows error toast", async ({
		api,
		mockReceipts,
		openReceiptsScreen,
		receiptCheckbox,
		removeReceiptsButton,
		verifyToastTexts,
		awaitCacheKey,
		snapshotQueries,
		receiptPreviewNamed,
	}) => {
		const { receipts } = await mockReceipts();
		const [firstReceipt] = receipts;
		assert.ok(firstReceipt);
		await openReceiptsScreen({ awaitReceipts: receipts.length });

		await receiptCheckbox.first().click();

		const mockErrorMessage = `Mock "receipts.remove" error`;
		api.mockFirst("receipts.remove", () => {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: mockErrorMessage,
			});
		});

		await snapshotQueries(
			async () => {
				await removeReceiptsButton.click();
				await awaitCacheKey("receipts.remove", { error: 1 });
				await verifyToastTexts(mockErrorMessage);
			},
			{ name: "error" },
		);
		await expect(receiptPreviewNamed(firstReceipt.name)).toBeVisible();
	});
});

test.describe("Receipt preview", () => {
	test("Preview and receipt sum the rounded line totals", async ({
		page,
		mockReceipts,
		openReceiptsScreen,
		receiptPreviewNamed,
	}) => {
		const { receipts } = await mockReceipts({
			amount: 1,
			generateReceiptBase: (opts) => ({
				...defaultGenerateReceiptBase(opts),
				currencyCode: "USD",
			}),
			generateReceiptItems: (opts) =>
				defaultGenerateReceiptItems(opts)
					.slice(0, 2)
					.map((item) => ({
						...item,
						price: 201n,
						quantity: 0.5,
					})),
		});
		const [receipt] = receipts;
		assert.ok(receipt);
		await openReceiptsScreen({ awaitReceipts: 1 });
		const preview = receiptPreviewNamed(receipt.name);
		await expect(preview).toContainText("$2.02");
		await preview.click();
		await expect(page.getByText("2.02", { exact: true })).toBeVisible();
	});

	test("Preview shows name, sum and owner key", async ({
		page,
		icon,
		mockReceipts,
		openReceiptsScreen,
		receiptPreviewNamed,
	}) => {
		const { receipts } = await mockReceipts({
			amount: 3,
			generateReceipt: foreignFirst,
		});
		const [firstReceipt] = receipts;
		assert.ok(firstReceipt);
		await openReceiptsScreen({ awaitReceipts: receipts.length });

		for (const receipt of receipts) {
			const sum = receipt.items.reduce(
				(total, item) => total + getItemTotal(item),
				0n,
			);
			await expect(receiptPreviewNamed(receipt.name)).toBeVisible();
			await expect(
				page.getByText(
					await formatBrowserCurrency(page, receipt.currencyCode, sum),
				),
			).toBeVisible();
		}
		await expect(icon("key")).toHaveCount(2);
		const firstReceiptLink = receiptPreviewNamed(firstReceipt.name);
		await firstReceiptLink.click();
		await page.expectUrl({
			to: "/receipts/$id",
			params: { id: firstReceipt.id },
		});
	});

	test("Guest preview skips a debt that only the receipt owner has", async ({
		api,
		mockReceipts,
		openReceiptsScreen,
		receiptPreviewNamed,
	}) => {
		const { receipts } = await mockReceipts({
			amount: 1,
			generateReceipt: (opts) => {
				const [owner] = opts.peers;
				assert.ok(owner);
				return {
					...defaultGenerateReceipt(opts),
					ownerPeerId: owner.id,
					participants: opts.receiptParticipants.map((participant) => ({
						...participant,
						role: participant.peerId === owner.id ? "owner" : "editor",
					})),
					debts: {
						direction: "incoming",
						id: opts.faker.string.uuid(),
						hasMine: false,
						hasForeign: true,
					},
				};
			},
		});
		const [receipt] = receipts;
		assert.ok(receipt);
		await openReceiptsScreen({ awaitReceipts: 1 });
		await expect(
			receiptPreviewNamed(receipt.name).getByRole("img", {
				name: "Not synced",
			}),
		).toBeVisible();
		const actions = await api.getActions();
		expect(actions.filter(([, key]) => key === "debts.get")).toEqual([]);
	});

	test("A zero balance is out of sync only while a linked debt remains", async ({
		mockReceipts,
		openReceiptsScreen,
		receiptPreviewNamed,
	}) => {
		const { receipts } = await mockReceipts({
			amount: 2,
			generateDebts: (opts) =>
				opts.index === 0 ? defaultGenerateDebtsFromReceipt(opts) : [],
			generateReceipt: (opts) =>
				defaultGenerateReceipt({
					...opts,
					receiptItemsWithConsumers: opts.receiptItemsWithConsumers.map(
						(item) => ({
							...item,
							consumers: item.consumers.filter(
								({ peerId }) => peerId === opts.selfPeerId,
							),
						}),
					),
				}),
		});
		const [stale, balanced] = receipts;
		assert.ok(stale && balanced);
		await openReceiptsScreen({ awaitReceipts: receipts.length });
		await expect(
			receiptPreviewNamed(stale.name).getByRole("img", { name: "Out of sync" }),
		).toBeVisible();
		await expect(
			receiptPreviewNamed(balanced.name).getByRole("img", {
				name: "Synced",
				exact: true,
			}),
		).toBeVisible();
	});

	test("Debts of removed participants stay visible for review, not automatic removal", async ({
		api,
		page,
		mockReceipts,
		openReceiptsScreen,
		receiptPreview,
	}) => {
		const { debts, peers } = await mockReceipts({
			amount: 1,
			generateDebts: defaultGenerateDebtsFromReceipt,
			generateReceipt: (opts) =>
				defaultGenerateReceipt({
					...opts,
					receiptParticipants: opts.receiptParticipants.filter(
						({ peerId }) => peerId === opts.selfPeerId,
					),
					receiptItemsWithConsumers: opts.receiptItemsWithConsumers.map(
						(item) => ({
							...item,
							consumers: item.consumers.filter(
								({ peerId }) => peerId === opts.selfPeerId,
							),
						}),
					),
				}),
		});
		await openReceiptsScreen({ awaitReceipts: 1 });
		await expect(
			receiptPreview.getByRole("img", { name: "Out of sync" }),
		).toBeVisible();
		await receiptPreview.click();
		const warning = page.getByRole("alert", { name: "Review linked debts" });
		await expect(warning).toBeVisible();
		await expect(
			page.getByRole("button", { name: "Synced" }),
		).not.toBeAttached();
		await expect(
			page.getByRole("button", { name: "Update debts" }),
		).not.toBeAttached();
		expect(debts.length).toBeGreaterThan(0);
		for (const debt of debts) {
			const peer = peers.find(({ id }) => id === debt.peerId);
			assert.ok(peer);
			await expect(
				warning.getByRole("link", { name: peer.name }),
			).toHaveAttribute("href", `/debts/${debt.id}`);
		}
		const actions = await api.getActions();
		expect(actions.filter(([, key]) => key === "debts.remove")).toEqual([]);
	});

	test("Receipt with undistributed items shows empty items tooltip", async ({
		page,
		mockReceipts,
		openReceiptsScreen,
		emptyItemsBadge,
		expectTooltip,
		receiptPreviewNamed,
	}) => {
		const { receipts } = await mockReceipts({
			amount: 1,
			generateReceiptItemsWithConsumers: (opts) => {
				const [first, ...rest] = defaultGenerateReceiptItemsWithConsumers(opts);
				assert.ok(first);
				return [{ ...first, consumers: [] }, ...rest];
			},
		});
		const [receipt] = receipts;
		assert.ok(receipt);
		await openReceiptsScreen({ awaitReceipts: 1 });
		const link = page
			.getByRole("link")
			.filter({ has: receiptPreviewNamed(receipt.name) });
		await expect(link).toHaveAccessibleName(/1 empty item\(s\)/);
		await expect(link.getByRole("button")).toHaveCount(0);
		await link.getByRole("checkbox").press("Tab");
		await expect(link.locator(":focus")).toHaveCount(0);
		await expect(emptyItemsBadge).toBeVisible();
		await expectTooltip(emptyItemsBadge, "1 empty item(s)");
	});

	test("Receipt with matched items shows info tooltip", async ({
		icon,
		api,
		mockReceipts,
		openReceiptsScreen,
		receiptPreviewNamed,
		searchReceiptsInput,
		awaitCacheKey,
		faker,
		expectTooltip,
	}) => {
		const { receipts } = await mockReceipts({ amount: 1 });
		const [receipt] = receipts;
		assert.ok(receipt);
		const [firstItem] = receipt.items;
		assert.ok(firstItem);
		await openReceiptsScreen({ awaitReceipts: 1 });

		const preview = receiptPreviewNamed(receipt.name).visible();
		await expect(preview).toBeVisible();
		const infoIcon = preview.locator(icon("info"));
		await expect(infoIcon).toBeHidden();

		api.mockFirst("receipts.getPaged", ({ input }) => ({
			count: 1,
			cursor: input.cursor,
			items: [
				{
					id: receipt.id,
					highlights: [[0, 4]],
					matchedItems: [
						{ id: firstItem.id, highlights: [] },
						{ id: faker.string.uuid(), highlights: [] },
					],
				},
			],
		}));
		await searchReceiptsInput.fill(firstItem.name);
		await awaitCacheKey("receipts.getPaged", {
			success: 1,
			input: {
				limit: DEFAULT_LIMIT,
				orderBy: "date-desc",
				filters: { query: firstItem.name },
				cursor: 0,
			},
		});

		await expect(infoIcon).toBeVisible();
		await expectTooltip(
			infoIcon,
			[`- ${firstItem.name}`, "Matched item not found"].join(""),
		);
	});
});

test("'receipts.getPaged' error shows error message", async ({
	page,
	api,
	mockBase,
	errorMessage,
	awaitCacheKey,
	consoleManager,
	snapshotQueries,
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

	await snapshotQueries(
		async () => {
			await page.navigate({ to: "/receipts" });
			await awaitCacheKey("receipts.getPaged", { error: 1 });
			await expect(errorMessage(mockErrorMessage)).toBeVisible();
		},
		{ name: "error" },
	);
});
