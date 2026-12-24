import { expect } from "~tests/frontend/fixtures";

import { test } from "./utils";

test("Pending icon-only buttons replace the icon with a spinner", async ({
	openShowcaseTab,
	page,
	loader,
	icon,
}) => {
	await openShowcaseTab("buttons");
	const syncing = page.getByRole("button", { name: "Syncing", exact: true });
	await expect(syncing.locator(loader)).toBeVisible();
	await expect(syncing.locator(icon("sync"))).toBeHidden();
});

test("Disabled and loading button links have no destination", async ({
	openShowcaseTab,
	showcaseSection,
	loader,
}) => {
	await openShowcaseTab("links");
	const links = showcaseSection("ButtonLink");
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

test("Autocomplete filters groups and selects a match", async ({
	openShowcaseTab,
	page,
}) => {
	await openShowcaseTab("inputs");
	const fruit = page.getByRole("combobox", { name: "Fruit", exact: true });
	await fruit.fill("lem");
	await expect(fruit).toHaveAttribute("aria-expanded", "true");
	await expect(page.getByRole("option")).toHaveText("Lemon");
	await page.getByRole("option", { name: "Lemon" }).click();
	await expect(fruit).toHaveAttribute("aria-expanded", "false");
	await expect(fruit).toHaveValue("Lemon");
	await expect(page.getByText("Selected: Lemon")).toBeVisible();
	await expect(page.getByRole("combobox", { name: "Locked" })).toBeDisabled();
});

test("Pagination controls announce their direction and respect page limits", async ({
	openShowcaseTab,
	showcaseSection,
}) => {
	await openShowcaseTab("misc");
	const pages = showcaseSection("Pagination");
	const next = pages.getByRole("button", { name: "Next page" }).first();
	await expect(next).toBeDisabled();
	await pages.getByRole("button", { name: "Previous page" }).first().click();
	await expect(next).toBeEnabled();
	await expect(
		pages.getByRole("button", { name: "Skip pages" }).first(),
	).toBeVisible();
});

test("Email verification alert previews a resend without sending email", async ({
	openShowcaseTab,
	showcaseSection,
	snapshotQueries,
}) => {
	await openShowcaseTab("misc");
	const alert = showcaseSection("Alert").getByRole("alert");
	await expect(alert).toHaveAccessibleName("Your email is not verified!");
	await snapshotQueries(async () => {
		await alert.getByRole("button", { name: "Resend email" }).click();
		await expect(alert).toHaveAccessibleName(
			"Email successfully sent to alex@example.com!",
		);
	});
});

test("Dropdown typeahead focuses the matching action", async ({
	openShowcaseTab,
	page,
}) => {
	await openShowcaseTab("dialog");
	await page.getByRole("button", { name: "Open menu" }).press("Enter");
	const edit = page.getByRole("menuitem", { name: "Edit" });
	await expect(edit).toBeFocused();
	await edit.press("s");
	await expect(page.getByRole("menuitem", { name: "Share" })).toBeFocused();
});

test("A required selection keeps its final item", async ({
	openShowcaseTab,
	page,
}) => {
	await openShowcaseTab("dialog");
	await page.getByRole("button", { name: /Basket/ }).click();
	for (const name of ["Apple", "Cherry", "Passion fruit", "Blood orange"]) {
		await page.getByRole("option", { name }).click();
	}
	await expect(page.getByRole("option", { selected: true })).toHaveText(
		"Blood orange",
	);
});

test("Playwright renders loading indicators without motion", async ({
	openShowcaseTab,
	page,
	html,
	loader,
	skeleton,
}) => {
	await openShowcaseTab("misc");
	await expect(html).toHaveAttribute("data-reduce-motion", "true");
	expect(
		await page.evaluate(
			() => matchMedia("(prefers-reduced-motion: reduce)").matches,
		),
	).toBe(true);
	await expect(loader.first()).toHaveCSS("animation-name", "none");
	await page.getByRole("tab", { name: "Skeleton" }).click();
	await expect(skeleton.first()).toBeVisible();
	await expect
		.poll(() =>
			html.evaluate((el) => el.getAnimations({ subtree: true }).length),
		)
		.toBe(0);
});

test("Pending edits respect continuous updates and explicitly disabled inputs", async ({
	openShowcaseTab,
	showcaseSection,
}) => {
	await openShowcaseTab("inputs");
	const inputs = showcaseSection("Input");
	await expect(inputs.getByLabel("Disabled")).toBeDisabled();
	await expect(inputs.getByLabel("Saving name")).toBeDisabled();
	const notes = inputs.getByLabel("Autosaving notes");
	await notes.fill("Extra napkins");
	await expect(notes).toHaveValue("Extra napkins");
});

test("Typography preserves heading levels and inline code", async ({
	openShowcaseTab,
	showcaseSection,
}) => {
	await openShowcaseTab("text");
	const typography = showcaseSection("Typography");
	for (const level of [1, 2, 3, 4, 5, 6]) {
		await expect(
			typography.getByRole("heading", { level, name: `Variant h${level}` }),
		).toBeVisible();
	}
	await expect(typography.getByRole("code")).toHaveText("Variant code");
});

test("Swatches show both theme colors and update in dark mode", async ({
	openShowcaseTab,
	page,
}) => {
	await openShowcaseTab("colors");
	const swatches = page.getByRole("tabpanel").getByRole("img");
	await expect(swatches).toHaveCount(16);
	const background = page.getByRole("img", { name: "Default background" });
	const foreground = page.getByRole("img", { name: "Default foreground" });
	const light = await background.evaluate(
		(el) => getComputedStyle(el).backgroundColor,
	);
	expect(light).not.toBe("rgba(0, 0, 0, 0)");
	await expect(foreground).not.toHaveCSS("background-color", light);
	await page.emulateMedia({ colorScheme: "dark" });
	await expect(background).not.toHaveCSS("background-color", light);
});

test("Only the enabled sign selector can change direction", async ({
	openShowcaseTab,
	page,
	withLoader,
}) => {
	await openShowcaseTab("toggles");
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

test("Slider endpoints respond to the keyboard", async ({
	openShowcaseTab,
	page,
}) => {
	await openShowcaseTab("numbers");
	const zoom = page.getByRole("slider", { name: "Zoom" });
	await zoom.press("ArrowUp");
	await expect(zoom).toHaveValue("2");
	await zoom.press("End");
	await expect(zoom).toHaveValue("5");
	await zoom.press("Home");
	await expect(zoom).toHaveValue("1");
});

test("Confirm discarding unsaved changes", async ({
	openShowcaseTab,
	modalCross,
	page,
	toast,
}) => {
	await openShowcaseTab("dialog");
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

test("Inline error offers retry without blocking the page", async ({
	openShowcaseTab,
	page,
	toast,
}) => {
	await openShowcaseTab("misc");
	const error = page.getByRole("alertdialog", {
		name: "Could not save receipt",
	});
	await expect(error).toHaveAccessibleDescription(
		"Check your connection and try again.",
	);
	await expect(toast).toHaveCount(0);
	await error.getByRole("button", { name: "Retry" }).click();
	await expect(error).toBeHidden();
});

test("Number input clamps edits to its bounds", async ({
	openShowcaseTab,
	page,
}) => {
	await openShowcaseTab("numbers");
	const discount = page.getByRole("textbox", { name: "Discount (0–100)" });
	await discount.fill("125");
	await discount.blur();
	await expect(discount).toHaveValue("100");
	await discount.press("Home");
	await expect(discount).toHaveValue("0");
});
