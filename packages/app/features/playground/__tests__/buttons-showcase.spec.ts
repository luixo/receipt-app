import { expect } from "~tests/frontend/fixtures";

import { showcaseTest } from "./utils";

const test = showcaseTest("Buttons");

test("Pending icon-only buttons replace the icon with a spinner", async ({
	page,
	loader,
	icon,
}) => {
	const syncing = page.getByRole("button", { name: "Syncing", exact: true });
	await expect(syncing.locator(loader)).toBeVisible();
	await expect(syncing.locator(icon("sync"))).toBeHidden();
});
