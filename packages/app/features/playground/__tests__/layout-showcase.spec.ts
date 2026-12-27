import { expect } from "~tests/frontend/fixtures";

import { showcaseTest } from "./utils";

const test = showcaseTest("Layout");

test("Inline error offers retry without blocking the page", async ({
	page,
	toast,
}) => {
	const error = page.getByRole("alertdialog", {
		name: "Could not save receipt",
	});
	await expect(error.getByRole("heading", { level: 3 })).toHaveText(
		"Could not save receipt",
	);
	await expect(error).toHaveAccessibleDescription(
		"Check your connection and try again.",
	);
	await expect(toast).toHaveCount(0);
	await error.getByRole("button", { name: "Retry" }).click();
	await expect(error).toBeHidden();
});
