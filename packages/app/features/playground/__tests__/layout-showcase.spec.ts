import { expect } from "~tests/frontend/fixtures";

import { showcaseTest } from "./utils";

const test = showcaseTest("Layout");

test("Inline error offers retry without blocking the page", async ({
	page,
	modal,
	toast,
}) => {
	const error = page.getByRole("alert", {
		name: "Could not save receipt",
	});
	await expect(error.getByText("Could not save receipt")).toBeVisible();
	await expect(error).toHaveAccessibleDescription(
		"Check your connection and try again.",
	);
	await expect(modal()).toHaveCount(0);
	await expect(toast).toHaveCount(0);
	await error.getByRole("button", { name: "Retry" }).click();
	await expect(error).toBeHidden();
});
