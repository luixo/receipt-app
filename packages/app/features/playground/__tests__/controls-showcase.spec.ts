import { expect } from "~tests/frontend/fixtures";

import { showcaseTest } from "./utils";

const test = showcaseTest("Controls");

test("A required selection keeps its final item", async ({
	page,
	showcaseGroup,
}) => {
	await showcaseGroup("Selection").scrollIntoViewIfNeeded();
	const basket = page.getByRole("button", { name: /Basket/ });
	await basket.click();
	await expect(basket).toHaveAttribute("aria-expanded", "true");
	for (const name of ["Apple", "Cherry", "Passion fruit", "Blood orange"]) {
		await page.getByRole("option", { name }).click();
	}
	await expect(page.getByRole("option", { selected: true })).toHaveText(
		"Blood orange",
	);
});

test("Only the enabled sign selector can change direction", async ({
	page,
	withLoader,
}) => {
	const groups = page.getByTestId("sign-button-group");
	const disabled = groups.getByRole("button", { disabled: true });
	await expect(disabled).toHaveCount(4);
	await expect(withLoader(disabled)).toHaveCount(2);
	const negative = groups.getByRole("button", {
		name: "they paid",
		disabled: false,
	});
	await expect(negative).toHaveAttribute("aria-pressed", "false");
	await negative.click();
	await expect(negative).toHaveAttribute("aria-pressed", "true");
});

test("Slider endpoints respond to the keyboard", async ({ page }) => {
	const zoom = page.getByRole("slider", { name: "Zoom" });
	await zoom.press("ArrowUp");
	await expect(zoom).toHaveValue("2");
	await zoom.press("End");
	await expect(zoom).toHaveValue("5");
	await zoom.press("Home");
	await expect(zoom).toHaveValue("1");
});

test("Number input clamps edits to its bounds", async ({ page }) => {
	const discount = page.getByRole("textbox", { name: "Discount (0–100)" });
	await discount.fill("125");
	await discount.blur();
	await expect(discount).toHaveValue("100");
	await discount.press("Home");
	await expect(discount).toHaveValue("0");
});
