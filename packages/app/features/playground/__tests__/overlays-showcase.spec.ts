import { expect } from "~tests/frontend/fixtures";

import { showcaseTest } from "./utils";

const test = showcaseTest("Overlays");

test("Playwright renders loading indicators without motion", async ({
	page,
	html,
	loader,
	skeleton,
}) => {
	await expect(html).toHaveAttribute("data-reduce-motion", "true");
	expect(
		await page.evaluate(
			() => matchMedia("(prefers-reduced-motion: reduce)").matches,
		),
	).toBe(true);
	await expect(loader.first()).toHaveCSS("animation-name", "none");
	await page.getByRole("tab", { name: "Feedback" }).click();
	await expect(skeleton.first()).toBeVisible();
	await expect
		.poll(() =>
			html.evaluate((el) => el.getAnimations({ subtree: true }).length),
		)
		.toBe(0);
});

test("Confirm discarding unsaved changes", async ({
	modalCross,
	page,
	toast,
}) => {
	const trigger = page.getByRole("button", { name: "Discard changes" });
	await trigger.click();
	const dialog = page.getByRole("alertdialog", { name: "Discard changes" });
	await expect(dialog).toHaveAccessibleDescription(
		"Your edits to this receipt will be lost.",
	);
	await expect(toast).toHaveCount(0);
	await modalCross.click();
	await expect(page.getByText("Editing resumed")).toBeVisible();
	await expect(trigger).toBeFocused();
	await trigger.press("Enter");
	await dialog.getByRole("button", { name: "Discard", exact: true }).click();
	await expect(page.getByText("Changes discarded")).toBeVisible();
});

test("Standalone tooltip opens on keyboard focus", async ({
	showcaseSection,
	page,
}) => {
	const toggle = showcaseSection("Tooltip").getByRole("switch");
	await toggle.press("Shift+Tab");
	await expect(page.getByRole("tooltip")).toHaveText("Tooltip content");
	await page.keyboard.press("Tab");
	await expect(toggle).toBeFocused();
	await expect(page.getByRole("tooltip")).toBeHidden();
});

test("Dropdown typeahead focuses the matching action", async ({ page }) => {
	await page.getByRole("button", { name: "Open menu" }).press("Enter");
	const edit = page.getByRole("menuitem", { name: "Edit" });
	await expect(edit).toBeFocused();
	await edit.press("s");
	await expect(page.getByRole("menuitem", { name: "Share" })).toBeFocused();
});
