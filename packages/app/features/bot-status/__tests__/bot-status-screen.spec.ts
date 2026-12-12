import { expect, test } from "~tests/frontend/fixtures";

test("recognizes a matching Telegram identity anywhere in the user's links", async ({
	api,
	page,
	injectTelegramInitData,
}) => {
	const { user } = await api.mockUtils.authPage();
	api.mockFirst("auth.getBotLink", [
		{ userId: user.id, botType: "telegram", botIdentification: "1" },
		{ userId: user.id, botType: "telegram", botIdentification: "2" },
	]);
	await injectTelegramInitData(
		new URLSearchParams({ user: JSON.stringify({ id: 2 }) }).toString(),
	);
	await page.navigate({ to: "/bot-status", search: { bot: "telegram" } });
	await expect(
		page.getByText("You can now close this window and use the bot."),
	).toBeVisible();
});
