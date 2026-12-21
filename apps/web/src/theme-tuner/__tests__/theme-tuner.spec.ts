import { expect, test } from "~tests/frontend/fixtures";

test("The theme tuner keeps color offsets relative across edits and modes", async ({
	api,
	page,
}) => {
	await api.mockUtils.authPage();
	await page.navigate({ to: "/playground", search: { theme: "tune" } });
	const panel = page.getByRole("complementary", { name: "Theme tuner" });
	const token = panel.getByRole("combobox", { name: "Color token" });
	const hue = panel.getByRole("spinbutton", { name: "Hue" });
	const primary = page.getByRole("button", { name: "primary", exact: true });
	await expect(panel.getByRole("button", { name: "Reset all" })).toBeDisabled();
	const originalHue = await hue.inputValue();
	await token.selectOption("focus");
	await expect(hue).toHaveValue("0");
	await hue.fill("15");
	await token.selectOption("accent");
	await expect(hue).toHaveValue(originalHue);
	await panel.getByRole("spinbutton", { name: "Lightness" }).fill("60");
	await panel.getByRole("spinbutton", { name: "Chroma" }).fill("0.1");
	await hue.fill("120");
	await expect(primary).toHaveCSS("background-color", "oklch(0.6 0.1 120)");
	await panel.getByTitle("Switch color mode").click();
	await expect(hue).not.toHaveValue("120");
	await hue.fill("240");
	await panel.getByTitle("Switch color mode").click();
	await expect(hue).toHaveValue("120");
	await token.selectOption("focus");
	await expect(hue).toHaveValue("15");
	const focus = panel.getByLabel("Preview --focus");
	await expect(focus).toHaveCSS("background-color", "oklch(0.6 0.1 135)");
	await panel.getByRole("spinbutton", { name: "Lightness" }).fill("-10");
	await panel.getByRole("spinbutton", { name: "Chroma" }).fill("0.02");
	await expect(focus).toHaveCSS("background-color", "oklch(0.5 0.12 135)");
	await panel.getByRole("button", { name: "CSS" }).click();
	await expect(panel.getByRole("textbox")).toHaveValue(
		/:root\.light[\s\S]*var\(--accent\)[\s\S]*:root\.dark/,
	);
});

test("Pixel controls preview, minimize and reset on live components", async ({
	api,
	page,
}) => {
	await api.mockUtils.authPage();
	await page.navigate({ to: "/playground", search: { theme: "tune" } });
	const panel = page.getByRole("complementary", { name: "Theme tuner" });
	const primary = page.getByRole("button", { name: "primary", exact: true });
	await panel.getByRole("button", { name: "Sizes" }).click();
	const original = await primary.evaluate(
		(node) => getComputedStyle(node).borderRadius,
	);
	await panel.getByRole("slider", { name: "Base radius" }).fill("7");
	await panel.getByRole("spinbutton", { name: "Spacing unit" }).fill("5");
	await expect(primary).toHaveCSS("padding-left", "20px");
	await panel.getByRole("spinbutton", { name: "Button X" }).fill("22");
	await expect(primary).toHaveCSS("border-radius", "21px");
	await expect(primary).toHaveCSS("padding-left", "22px");
	await panel.getByLabel("Live preview").uncheck();
	await expect(primary).toHaveCSS("border-radius", original);
	await panel.getByLabel("Live preview").check();
	await page.setViewportSize({ width: 320, height: 500 });
	await expect(panel).toBeInViewport({ ratio: 1 });
	await panel.getByTitle("Minimize").click();
	await expect(primary).toHaveCSS("border-radius", "21px");
	await primary.click();
	await expect(page.getByText("Presses: 1")).toBeVisible();
	await panel.getByRole("button", { name: "Theme tuner" }).click();
	await panel.getByRole("button", { name: "Reset all" }).click();
	await expect(primary).toHaveCSS("border-radius", original);
});

test("Fields and cards can override the shared spacing scale", async ({
	page,
	api,
}) => {
	await api.mockUtils.authPage();
	await page.navigate({ to: "/playground", search: { theme: "tune" } });
	const panel = page.getByRole("complementary", { name: "Theme tuner" });
	await panel.getByRole("button", { name: "Sizes" }).click();
	await panel.getByRole("spinbutton", { name: "Spacing unit" }).fill("5");
	await panel.getByRole("spinbutton", { name: "Field radius" }).fill("13");
	await panel.getByRole("spinbutton", { name: "Field border" }).fill("2");
	await panel.getByRole("spinbutton", { name: "Field X" }).fill("17");
	await panel.getByRole("spinbutton", { name: "Field Y" }).fill("11");
	await page.getByRole("tab", { name: "Inputs" }).click();
	const field = page.getByRole("textbox", { name: "Reference" });
	await expect(field).toHaveCSS("border-radius", "13px");
	await expect(field).toHaveCSS("border-top-width", "2px");
	await expect(field).toHaveCSS("padding-left", "17px");
	await expect(field).toHaveCSS("padding-top", "11px");
	await panel.getByTitle("Reset Field Y").click();
	await expect(field).toHaveCSS("padding-top", "10px");
	await page.getByRole("tab", { name: "Misc" }).press("Enter");
	await panel.getByRole("spinbutton", { name: "Card" }).fill("9");
	await expect(
		page.getByRole("button", { name: "Press for details" }),
	).toHaveCSS("padding", "9px");
});

test("The tuner is opt-in and stays active while navigating", async ({
	api,
	page,
}) => {
	api.mockUtils.noAuthPage();
	const panel = page.getByRole("complementary", { name: "Theme tuner" });
	await page.navigate({ to: "/login" });
	await expect(panel).toHaveCount(0);
	await page.navigate({ to: "/login", search: { theme: "tune" } });
	await panel.getByRole("spinbutton", { name: "Hue" }).fill("177");
	await page
		.getByTestId("sticky-menu")
		.getByRole("link", { name: "Register" })
		.click();
	await page.expectUrl({ to: "/register", search: { theme: "tune" } });
	await expect(panel.getByRole("spinbutton", { name: "Hue" })).toHaveValue(
		"177",
	);
});
