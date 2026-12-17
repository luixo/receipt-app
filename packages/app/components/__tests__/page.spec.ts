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
