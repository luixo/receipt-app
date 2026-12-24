import { expect } from "~tests/frontend/fixtures";

import { showcaseTest } from "./utils";

const test = showcaseTest("Styles");

test("Typography preserves heading levels and inline code", async ({
	showcaseSection,
}) => {
	const typography = showcaseSection("Typography");
	for (const level of [1, 2, 3, 4, 5, 6]) {
		await expect(
			typography.getByRole("heading", { level, name: `Variant h${level}` }),
		).toBeVisible();
	}
	await expect(typography.getByRole("code")).toHaveText("Variant code");
});

test("Swatches show both theme colors and update in dark mode", async ({
	page,
	showcaseSection,
}) => {
	const swatches = showcaseSection(
		"Background and foreground colors",
	).getByRole("img");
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
