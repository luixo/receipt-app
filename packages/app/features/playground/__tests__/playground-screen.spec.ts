import { expect } from "~tests/frontend/fixtures";

import { test } from "./utils";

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
	showcaseSection,
	page,
}) => {
	await openShowcaseTab("inputs");
	await expect(page.getByRole("combobox", { name: "Locked" })).toBeDisabled();
	const fruit = page.getByRole("combobox", { name: "Fruit", exact: true });
	await fruit.fill("Mango");
	await expect(fruit).toHaveAttribute("aria-expanded", "false");
	await expect(fruit).toHaveAccessibleDescription("No fruit found");
	await fruit.fill("lem");
	await expect(fruit).toHaveAttribute("aria-expanded", "true");
	await expect(page.getByRole("option")).toHaveText("Lemon");
	await page.getByRole("option", { name: "Lemon" }).click();
	await expect(fruit).toHaveAttribute("aria-expanded", "false");
	await expect(fruit).toHaveValue("Lemon");
	await expect(page.getByText("Selected: Lemon")).toBeVisible();
	const section = showcaseSection("Autocomplete");
	await section.getByRole("button", { name: "Clear input" }).click();
	await expect(fruit).toHaveValue("");
	await expect(section.getByText("Selected: none")).toBeVisible();
});

test("Uncontrolled input clears both its default and edited values", async ({
	openShowcaseTab,
	showcaseSection,
}) => {
	await openShowcaseTab("inputs");
	const inputs = showcaseSection("Input");
	const name = inputs.getByRole("textbox", { name: "Receipt name" });
	const clear = inputs.getByRole("button", { name: "Clear input" });
	await clear.press("Enter");
	await expect(name).toHaveValue("");
	await expect(clear).toBeHidden();
	await name.fill("New receipt");
	await clear.click();
	await expect(name).toHaveValue("");
});

test("Pick a distant date by month and year", async ({
	openShowcaseTab,
	showcaseSection,
	page,
}) => {
	await openShowcaseTab("inputs");
	const dates = showcaseSection("DateInput");
	await dates.getByRole("button").first().click();
	const calendar = page.getByRole("dialog", { name: "Date" });
	await calendar
		.getByRole("combobox", { name: /year/i })
		.selectOption({ label: "2016" });
	await calendar
		.getByRole("combobox", { name: /month/i })
		.selectOption({ label: "February" });
	await calendar.getByRole("gridcell").filter({ hasText: /^14$/ }).click();
	await expect(calendar).toBeHidden();
	await expect(dates.getByText("Selected: 2016-02-14")).toBeVisible();
});

test("Pagination controls announce their direction and respect page limits", async ({
	openShowcaseTab,
	showcaseSection,
}) => {
	await openShowcaseTab("misc");
	const pages = showcaseSection("Pagination");
	const next = pages.getByRole("button", { name: "Next page" }).first();
	await expect(next).toBeDisabled();
	await pages
		.getByRole("button", { name: "Previous page", disabled: false })
		.click();
	await expect(next).toBeEnabled();
});

test("Standalone tooltip opens on keyboard focus", async ({
	openShowcaseTab,
	showcaseSection,
	page,
}) => {
	await openShowcaseTab("dialog");
	const toggle = showcaseSection("Tooltip").getByRole("switch");
	await toggle.press("Shift+Tab");
	await expect(page.getByRole("tooltip")).toHaveText("Tooltip content");
	await page.keyboard.press("Tab");
	await expect(toggle).toBeFocused();
	await expect(page.getByRole("tooltip")).toBeHidden();
});

test("Email verification alert previews a resend without sending email", async ({
	openShowcaseTab,
	showcaseSection,
	api,
}) => {
	await openShowcaseTab("misc");
	const alert = showcaseSection("Alert").getByRole("alert");
	await expect(alert).toHaveAccessibleName("Your email is not verified!");
	await alert.getByRole("button", { name: "Resend email" }).click();
	await expect(alert).toHaveAccessibleName(
		"Email successfully sent to alex@example.com!",
	);
	const actions = await api.getActions();
	expect(actions.map(([, key]) => key)).not.toContain("user.resendEmail");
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
		(el) => getComputedStyle(el).backgroundImage,
	);
	expect(light).not.toBe("none");
	await expect(foreground).not.toHaveCSS("background-image", light);
	await page.emulateMedia({ colorScheme: "dark" });
	await expect(background).not.toHaveCSS("background-image", light);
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

for (const locale of ["en-US", "ru-RU"]) {
	test.describe(`Number input in ${locale}`, () => {
		test.use({ locale });

		test("Accepts both decimal separators and formats on blur", async ({
			openShowcaseTab,
			page,
		}) => {
			await openShowcaseTab("numbers");
			const discount = page.getByRole("textbox", { name: "Discount (0–100)" });
			for (const value of ["12,34", "56.78"]) {
				await discount.selectText();
				await discount.pressSequentially(value);
				await discount.blur();
				const amount = Number(value.replace(",", "."));
				await expect(
					page.getByText(`Value: ${amount}`, { exact: true }),
				).toBeVisible();
				await expect(discount).toHaveValue(
					new Intl.NumberFormat(locale).format(amount),
				);
			}
		});
	});
}

test("Number input accepts pasted decimals and grouped amounts", async ({
	openShowcaseTab,
	page,
}) => {
	await openShowcaseTab("numbers");
	const quantity = page.getByRole("textbox", { name: "Quantity" });
	for (const [text, expected] of [
		["1,000", "1,000"],
		["1,234", "1,234"],
		["0,123", "0.123"],
		["12,3456", "12.346"],
		["1,234.5", "1,234.5"],
	] as const) {
		await quantity.selectText();
		await quantity.evaluate((input, value) => {
			const paste = new ClipboardEvent("paste", {
				clipboardData: new DataTransfer(),
				bubbles: true,
				cancelable: true,
			});
			paste.clipboardData?.setData("text/plain", value);
			input.dispatchEvent(paste);
		}, text);
		await quantity.blur();
		await expect(quantity).toHaveValue(expected);
	}
});
