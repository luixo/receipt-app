import { expect } from "~tests/frontend/fixtures";

import { linkError, rejectLink, test } from "./utils";

test("Missing Telegram user", async ({ openBot, emptyCard, linkButton }) => {
	await openBot({ injectedData: "" });
	await expect(emptyCard("Can't link the bot")).toContainText(
		'Open this page from the bot\'s "Authorize" button in Telegram.',
	);
	await expect(linkButton).toBeHidden();
});

test("Recognizes a matching identity anywhere in the user's links", async ({
	openBot,
	emptyCard,
	linkButton,
	snapshotQueries,
}) => {
	await snapshotQueries(async () => {
		await openBot({ linkIds: ["1", "2"] });
		await expect(emptyCard("Bot linked!")).toContainText(
			"You can now close this window and use the bot.",
		);
	});
	await expect(linkButton).toBeHidden();
});

test("Links only on request and closes the Mini App", async ({
	api,
	page,
	openBot,
	linkButton,
	closeButton,
	loader,
	snapshotQueries,
	verifyToastTexts,
	awaitCacheKey,
	telegramCloseCount,
}) => {
	await snapshotQueries(
		async () => {
			await openBot({ linkIds: ["1"] });
			await expect(linkButton).toBeVisible();
		},
		{ name: "unlinked" },
	);
	await expect(page).toHaveTitle("RA - Bot linking");
	const pause = api.createPause();
	api.mockFirst("auth.linkBot", async () => {
		await pause.promise;
	});
	await snapshotQueries(
		async () => {
			await linkButton.click();
			await awaitCacheKey("auth.linkBot", { pending: 1 });
			await expect(loader).toBeVisible();
			await expect(linkButton).toBeHidden();
			await verifyToastTexts("Linking bot..");
		},
		{ name: "loading" },
	);
	await snapshotQueries(
		async () => {
			pause.resolve();
			await expect(closeButton).toBeVisible();
			await verifyToastTexts("Bot linked!");
		},
		{ name: "success" },
	);
	await expect(telegramCloseCount()).resolves.toBe(0);
	await closeButton.click();
	await expect.poll(telegramCloseCount).toBe(1);
});

test("Retries a failed link", async ({
	api,
	openBot,
	linkButton,
	retryButton,
	closeButton,
	errorMessage,
	snapshotQueries,
	verifyToastTexts,
}) => {
	api.mockFirst("auth.linkBot", rejectLink);
	await openBot({ linkIds: ["1"] });
	await snapshotQueries(
		async () => {
			await linkButton.click();
			await expect(errorMessage(linkError)).toBeVisible();
			await verifyToastTexts(`Failed to link bot: ${linkError}`);
		},
		{ name: "error" },
	);
	api.mockFirst("auth.linkBot", undefined);
	await snapshotQueries(
		async () => {
			await retryButton.click();
			await expect(closeButton).toBeVisible();
			await verifyToastTexts("Bot linked!");
		},
		{ name: "retry" },
	);
});
