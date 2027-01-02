import { mergeTests } from "@playwright/test";
import { TRPCError } from "@trpc/server";
import assert from "node:assert";

import { test as debtsGroupTest } from "~app/components/app/__tests__/debts-group.utils";
import { DEFAULT_LIMIT } from "~app/utils/validation";
import { expect } from "~tests/frontend/fixtures";
import {
	defaultGenerateDebtIntentions,
	defaultGenerateDebts,
} from "~tests/frontend/generators/debts";
import { defaultGeneratePeers } from "~tests/frontend/generators/peers";

import { test as debtsScreenTest } from "./debts-screen.utils";

const test = mergeTests(debtsGroupTest, debtsScreenTest);

test.describe("On load", () => {
	test("with debts", async ({
		page,
		mockDebts,
		debtsGroup,
		awaitCacheKey,
		snapshotQueries,
	}) => {
		await mockDebts();
		await snapshotQueries(
			async () => {
				await page.navigate({ to: "/debts" });

				await expect(page).toHaveTitle("RA - Debts");
				await expect(page.getByRole("heading", { level: 1 })).toHaveText(
					"Debts",
				);
				await expect(debtsGroup.first()).toBeVisible();
				await awaitCacheKey("debts.getPeersPaged");
			},
			{ blacklistKeys: ["peers.get"] },
		);
	});

	test("with no debts", async ({
		api,
		page,
		mockDebts,
		debtsGroup,
		emptyCard,
		awaitCacheKey,
		snapshotQueries,
	}) => {
		await mockDebts({
			generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 0 }),
			generateDebts: (opts) => defaultGenerateDebts({ ...opts, amount: 0 }),
		});
		await snapshotQueries(async () => {
			await page.navigate({ to: "/debts" });
			await awaitCacheKey("debts.getPeersPaged");
		});
		await expect(debtsGroup).toHaveText("No debts yet");
		api.mockFirst("currency.top", () => ({ items: [] }));
		api.mockFirst("peers.suggestTop", () => ({ items: [] }));
		await emptyCard("You have no debts")
			.getByRole("link", { name: "Add debt" })
			.click();
		await page.expectUrl({ to: "/debts/add" });
	});

	test("opposite balances across peers net to zero without settling their debts", async ({
		page,
		mockDebts,
		debtsGroup,
		debtsGroupElement,
	}) => {
		await mockDebts({
			generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 2 }),
			generateDebts: (opts) =>
				defaultGenerateDebts({ ...opts, amount: 1 }).map((debt) => ({
					...debt,
					currencyCode: "USD",
					amount: opts.peerId === opts.peers[0]?.id ? 1000n : -1000n,
				})),
		});
		await page.navigate({ to: "/debts" });
		await expect(debtsGroup.first()).toHaveText("Net balance is zero");
		await expect(debtsGroupElement).toHaveText(["$10.00", "$10.00"]);
	});

	test("with only resolved debts hidden", async ({
		api,
		page,
		mockDebts,
		showResolvedDebtsSwitch,
		peerDebtsPreview,
	}) => {
		const { peers } = await mockDebts({
			generateDebts: (opts) =>
				defaultGenerateDebts({ ...opts, amount: 2 }).map((debt, index) => ({
					...debt,
					currencyCode: "USD",
					amount: index === 0 ? 1000n : -1000n,
				})),
		});
		api.mockFirst("debts.getPeersPaged", ({ input, next }) =>
			input.filters?.showResolved
				? next()
				: { count: 0, cursor: input.cursor, items: [] },
		);
		await page.navigate({ to: "/debts" });
		const noResults = page.getByText("No debts under given filters");
		await expect(noResults).toBeVisible();
		await showResolvedDebtsSwitch.click();
		await expect(peerDebtsPreview).toHaveCount(peers.length);
		await expect(noResults).toBeHidden();
	});
});

test("Show resolved debts toggle filters debts", async ({
	page,
	mockDebts,
	showResolvedDebtsSwitch,
	awaitCacheKey,
	snapshotQueries,
}) => {
	await mockDebts({
		generateDebts: (opts) =>
			defaultGenerateDebts({ ...opts, amount: 3 }).map((debt, index) => ({
				...debt,
				amount: index === 0 ? 0n : debt.amount,
			})),
	});
	await page.navigate({ to: "/debts" });

	await expect(showResolvedDebtsSwitch).toBeVisible();
	await expect(page.getByRole("switch")).toHaveAccessibleName(
		"Show resolved debts",
	);
	await expect(showResolvedDebtsSwitch).not.toBeChecked();

	await snapshotQueries(
		async () => {
			await showResolvedDebtsSwitch.click();
			await awaitCacheKey("debts.getPeersPaged", {
				input: { cursor: 0, limit: 10, filters: { showResolved: true } },
				success: 1,
			});
		},
		{ name: "show-resolved" },
	);

	await expect(showResolvedDebtsSwitch).toBeChecked();

	await snapshotQueries(
		async () => {
			await showResolvedDebtsSwitch.click();
			await awaitCacheKey("debts.getAll");
		},
		{ name: "hide-resolved" },
	);
});

test("Pagination is visible when there are many peers", async ({
	page,
	mockPagedPeers,
	paginationBlock,
	awaitCacheKey,
}) => {
	await mockPagedPeers();

	await page.navigate({ to: "/debts" });
	await awaitCacheKey("debts.getPeersPaged");

	await expect(paginationBlock).toBeVisible();
});

test("Peer with all zero debt sums is hidden", async ({
	page,
	mockDebts,
	awaitCacheKey,
	peerDebtsPreview,
	faker,
}) => {
	const peersAmount = faker.number.int({ min: 4, max: DEFAULT_LIMIT });
	const emptyPeersAmount = faker.number.int({ min: 2, max: peersAmount });
	const { peers } = await mockDebts({
		generatePeers: (opts) =>
			defaultGeneratePeers({ ...opts, amount: peersAmount }),
		generateDebts: (opts) => {
			const peerIndex = opts.peers.findIndex((peer) => peer.id === opts.peerId);
			if (peerIndex < emptyPeersAmount) {
				const [debt] = defaultGenerateDebts({ ...opts, amount: 1 });
				assert.ok(debt);
				return [debt, { ...debt, amount: -debt.amount }];
			}
			return defaultGenerateDebts(opts);
		},
	});
	await page.navigate({ to: "/debts" });
	await awaitCacheKey("debts.getAllPeer", { success: peers.length });
	await expect(peerDebtsPreview).toHaveCount(peersAmount - emptyPeersAmount);
});

test("Loading state shows spinner on page change", async ({
	page,
	api,
	mockPagedPeers,
	paginationBlock,
	loader,
	awaitCacheKey,
	snapshotQueries,
}) => {
	await mockPagedPeers();
	const secondPageInput = {
		limit: 10,
		filters: { showResolved: false },
		cursor: 10,
	};

	await page.navigate({ to: "/debts" });
	await awaitCacheKey("debts.getPeersPaged");
	await expect(paginationBlock).toBeVisible();

	const pause = api.createPause();
	api.mockFirst("debts.getPeersPaged", async ({ next }) => {
		await pause.promise;
		return next();
	});

	await snapshotQueries(
		async () => {
			await paginationBlock
				.getByRole("button", { name: "2", exact: true })
				.click();
			await awaitCacheKey("debts.getPeersPaged", {
				input: secondPageInput,
				pending: 1,
			});
			await expect(loader).toBeVisible();
			pause.resolve();
			await awaitCacheKey("debts.getPeersPaged", {
				input: secondPageInput,
				success: 1,
			});
			await expect(loader).toBeHidden();
		},
		{ name: "page-2", blacklistKeys: ["peers.get"] },
	);
});

test.describe("Header aside", () => {
	test("Add debt button", async ({ api, page, mockDebts }) => {
		await mockDebts();
		await page.navigate({ to: "/debts" });

		api.mockFirst("currency.top", () => ({ items: [] }));
		api.mockFirst("peers.suggestTop", () => ({ items: [] }));
		await page.getByRole("link", { name: "Add debt" }).click();
		await page.expectUrl({ to: "/debts/add" });
	});

	test("Transfer button", async ({ api, page, mockDebts }) => {
		await mockDebts();
		await page.navigate({ to: "/debts" });

		api.mockFirst("peers.suggestTop", () => ({ items: [] }));
		await page.getByRole("link", { name: "Transfer" }).click();
		await page.expectUrl({ to: "/debts/transfer" });
	});

	test.describe("Debt intentions button", () => {
		test("Navigates", async ({
			page,
			api,
			mockDebts,
			faker,
			awaitCacheKey,
			debtIntentionsButton,
			stickyMenu,
		}) => {
			const {
				peers: [firstPeer],
			} = await mockDebts();
			assert.ok(firstPeer);
			api.mockFirst("debtIntentions.getAll", {
				items: defaultGenerateDebtIntentions({
					faker,
					amount: 6,
					peerId: firstPeer.id,
				}),
			});
			await page.navigate({ to: "/debts" });

			await awaitCacheKey("debtIntentions.getAll");
			await expect(
				stickyMenu.getByRole("link", { name: "Debts" }).getByTestId("badge"),
			).toHaveText("6");
			await debtIntentionsButton.click();
			await page.expectUrl({ to: "/debts/intentions" });
		});

		test("Disabled when no intentions", async ({
			page,
			api,
			mockDebts,
			awaitCacheKey,
			debtIntentionsButton,
		}) => {
			await mockDebts();
			api.mockFirst("debtIntentions.getAll", { items: [] });
			await page.navigate({ to: "/debts" });

			await awaitCacheKey("debtIntentions.getAll");
			await expect(debtIntentionsButton).toBeDisabled();
		});
	});
});

test("Peer debts preview navigates to peer debts screen", async ({
	page,
	mockDebts,
	peerDebtsPreview,
}) => {
	const {
		peers: [firstPeer],
	} = await mockDebts();
	assert.ok(firstPeer);
	await page.navigate({ to: "/debts" });

	await expect(peerDebtsPreview.first()).toBeVisible();
	await expect(peerDebtsPreview.first()).toHaveJSProperty("tabIndex", 0);
	await peerDebtsPreview.first().press("Enter");

	await page.expectUrl({
		to: "/debts/peer/$id",
		params: { id: firstPeer.id },
	});
});

test("'debts.getPeersPaged' error shows error message", async ({
	page,
	api,
	mockBase,
	errorMessage,
	awaitCacheKey,
	consoleManager,
	snapshotQueries,
}) => {
	await mockBase();
	api.mockFirst("debts.getByPeerPaged", { items: [], count: 0, cursor: 0 });
	const mockErrorMessage = `Mock "getPeersPaged" error`;
	api.mockFirst("debts.getPeersPaged", () => {
		throw new TRPCError({
			code: "FORBIDDEN",
			message: mockErrorMessage,
		});
	});
	consoleManager.ignore(mockErrorMessage);
	api.mockFirst("userSettings.get", { manualAcceptDebts: false });

	await snapshotQueries(
		async () => {
			await page.navigate({ to: "/debts" });
			await awaitCacheKey("debts.getPeersPaged", { error: 1 });
			await expect(errorMessage(mockErrorMessage)).toBeVisible();
		},
		{ name: "error" },
	);
});
