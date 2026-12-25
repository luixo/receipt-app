import type { Locator } from "@playwright/test";

import { expect, test as originalTest } from "~tests/frontend/fixtures";

const test = originalTest.extend<{
	menuLink: (name: string) => Locator;
}>({
	menuLink: ({ stickyMenu }, use) =>
		use((name) => stickyMenu.getByRole("link", { name })),
});

test("Signed-out", async ({ api, page, menuLink }) => {
	api.mockUtils.noAuthPage();
	await page.navigate({ to: "/login" });
	await expect(menuLink("Login")).toHaveAttribute("aria-current", "page");
	await menuLink("Register").click();
	await page.expectUrl({ to: "/register" });
});

test("The scroll area ends above the menu and fills the viewport without it", async ({
	api,
	page,
	stickyMenu,
}) => {
	api.mockUtils.noAuthPage();
	await page.setViewportSize({ width: 320, height: 480 });
	await page.navigate({ to: "/login" });
	const scroll = page.getByTestId("page-scroll");
	await expect(stickyMenu).toBeInViewport({ ratio: 1 });
	const bottom = () =>
		scroll.evaluate((node) => node.getBoundingClientRect().bottom);
	await expect
		.poll(bottom)
		.toBe(
			await stickyMenu.evaluate((node) => node.getBoundingClientRect().top),
		);
	await page.navigate({ to: "/login", search: { bot: "telegram" } });
	await expect(stickyMenu).toBeHidden();
	await expect.poll(bottom).toBe(480);
});

test("Signed-in", async ({ api, faker, page, stickyMenu, menuLink }) => {
	await api.mockUtils.authPage();
	api.mockFirst("userConnectionIntentions.getAll", {
		inbound: [
			{ user: { id: faker.string.uuid(), email: faker.internet.email() } },
		],
		outbound: [],
	});
	await page.navigate({ to: "/settings" });
	await expect(menuLink("Settings")).toHaveAttribute("aria-current", "page");
	await expect(stickyMenu.getByText("1", { exact: true })).toBeVisible();
	await menuLink("User").click();
	await page.expectUrl({ to: "/user" });
	await expect(stickyMenu.getByText("1", { exact: true })).toBeVisible();
});
