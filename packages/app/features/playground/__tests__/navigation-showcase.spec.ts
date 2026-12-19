import { expect } from "~tests/frontend/fixtures";

import { showcaseTest } from "./utils";

const test = showcaseTest("Navigation");

test("Disabled and loading button links have no destination", async ({
	showcaseSection,
	loader,
}) => {
	const links = showcaseSection("Button links");
	await expect(
		links.getByRole("link", { name: "Register", exact: true }),
	).toHaveAttribute("href", "/register");
	for (const name of ["Disabled", "Registering"]) {
		const link = links.getByRole("link", { name });
		await expect(link).toBeVisible();
		await expect(link).toBeDisabled();
		await expect(link).not.toHaveAttribute("href");
		await expect(link).toHaveAttribute("tabindex", "-1");
	}
	await expect(links.getByText("Registering").locator(loader)).toBeVisible();
});

test("Pagination controls announce their direction and respect page limits", async ({
	showcaseSection,
}) => {
	const pages = showcaseSection("Pagination");
	const next = pages.getByRole("button", { name: "Next page" }).first();
	await expect(next).toBeDisabled();
	await pages.getByRole("button", { name: "Previous page" }).first().click();
	await expect(next).toBeEnabled();
	await pages
		.getByRole("button", { name: "Go to page 6", exact: true })
		.click();
	await expect(pages.getByText("Page: 6", { exact: true })).toBeVisible();
	await pages
		.getByRole("button", { name: "Go to page 1", exact: true })
		.click();
	await expect(pages.getByText("Page: 1", { exact: true })).toBeVisible();
});
