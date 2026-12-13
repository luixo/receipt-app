import { expect } from "~tests/frontend/fixtures";

import { linkError, rejectLink, test } from "./utils";

test("Missing Telegram user", async ({
	openBot,
	emptyCard,
	expectScreenshotWithSchemes,
}) => {
	await openBot({ injectedData: "" });
	await expect(emptyCard("Can't link the bot")).toBeVisible();
	await expectScreenshotWithSchemes("missing-user.png", {
		noStickyMenuMask: true,
	});
});

test("Already linked", async ({
	openBot,
	emptyCard,
	expectScreenshotWithSchemes,
}) => {
	await openBot({ linkIds: ["1", "2"] });
	await expect(emptyCard("Bot linked!")).toBeVisible();
	await expectScreenshotWithSchemes("already-linked.png", {
		noStickyMenuMask: true,
	});
});

test("'auth.linkBot' mutation", async ({
	api,
	openBot,
	linkButton,
	retryButton,
	closeButton,
	loader,
	errorMessage,
	verifyToastTexts,
	expectScreenshotWithSchemes,
}) => {
	api.mockFirst("auth.linkBot", rejectLink);
	await openBot({ linkIds: ["1"] });
	await expect(linkButton).toBeVisible();
	await expectScreenshotWithSchemes("unlinked.png", { noStickyMenuMask: true });

	await linkButton.click();
	await expect(errorMessage(linkError)).toBeVisible();
	await verifyToastTexts(`Failed to link bot: ${linkError}`);
	await expectScreenshotWithSchemes("error.png", { noStickyMenuMask: true });

	const pause = api.createPause();
	api.mockFirst("auth.linkBot", async () => {
		await pause.promise;
	});
	await retryButton.click();
	await expect(loader).toBeVisible();
	await verifyToastTexts("Linking bot..");
	await expectScreenshotWithSchemes("loading.png", { noStickyMenuMask: true });

	pause.resolve();
	await expect(closeButton).toBeVisible();
	await verifyToastTexts("Bot linked!");
	await expectScreenshotWithSchemes("success.png", { noStickyMenuMask: true });
});
