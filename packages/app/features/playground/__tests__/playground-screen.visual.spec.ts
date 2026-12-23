import type { Page } from "@playwright/test";
import path from "node:path";
import { capitalize } from "remeda";

import { showcaseTabs } from "~app/features/playground/consts";
import { expect } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

import { test } from "./utils";

for (const showcaseTab of showcaseTabs) {
	test(`Playground: ${showcaseTab}`, async ({
		openShowcaseTab,
		page,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab(showcaseTab);
		await expectScreenshotWithSchemes(showcaseTab.toLowerCase(), {
			fullPage: true,
			locator: page.getByRole("tabpanel", {
				name: capitalize(showcaseTab),
				exact: true,
			}),
			hideStickyMenu: true,
			mask: [page.getByTestId("playground-tabs")],
		});
	});
}

test.describe("Openables", () => {
	test("Open multi-select", async ({
		page,
		openShowcaseTab,
		modal,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab("dialog");
		await page.getByText("Choose fruit").click();
		await expect(page.getByRole("option", { name: "Banana" })).toBeDisabled();
		await page.getByRole("option", { name: "Apple" }).click();
		await expect(page.getByRole("option", { selected: true })).toHaveText(
			"Apple",
		);
		await expectScreenshotWithSchemes("multi-select", {
			locator: modal(),
			pixelsPreset: "surface",
			shift: 5,
			hideStickyMenu: true,
		});
	});

	test("Open modal", async ({
		page,
		openShowcaseTab,
		modal,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab("dialog");
		await page.getByRole("button", { name: "Open modal" }).click();
		await expectScreenshotWithSchemes("open-modal", {
			locator: modal(),
			pixelsPreset: "surface",
			shift: 1,
			hideStickyMenu: true,
		});
	});

	test("Open dropdown", async ({
		page,
		openShowcaseTab,
		modal,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab("dialog");
		await page.getByRole("button", { name: "Open menu" }).click();
		await expectScreenshotWithSchemes("dropdown", {
			locator: modal(),
			pixelsPreset: "surface",
			shift: 8,
			hideStickyMenu: true,
		});
	});

	test("Scrollable modal without a header or close icon", async ({
		page,
		openShowcaseTab,
		modal,
		modalCross,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab("dialog");
		await page.getByRole("button", { name: "Review items" }).click();
		const dialog = modal();
		await expect(dialog.getByText("Item 1", { exact: true })).toBeInViewport();
		await expect(modalCross).toHaveCount(0);
		const last = dialog.getByText("Item 20");
		await expect(last).not.toBeInViewport();
		await last.scrollIntoViewIfNeeded();
		await expect(last).toBeInViewport();
		await expectScreenshotWithSchemes("long-modal", {
			locator: dialog,
			pixelsPreset: "surface",
			shift: 12,
			hideStickyMenu: true,
		});
		await dialog.getByRole("button", { name: "Done" }).click();
		await expect(dialog).toBeHidden();
	});

	test(
		"Autocomplete suggestions",
		onlyOn.biggest,
		async ({ page, openShowcaseTab, modal, expectScreenshotWithSchemes }) => {
			await openShowcaseTab("inputs");
			await page.getByRole("combobox", { name: "Fruit" }).click();
			await expect(page.getByRole("option", { name: "Apple" })).toBeVisible();
			await expect(modal().getByText("Citrus")).toBeVisible();
			await expectScreenshotWithSchemes("autocomplete", {
				locator: modal(),
				pixelsPreset: "surface",
				shift: 6,
				hideStickyMenu: true,
			});
		},
	);

	test(
		"Hover tooltip",
		onlyOn.biggest,
		async ({
			page,
			openShowcaseTab,
			expectTooltip,
			expectScreenshotWithSchemes,
		}) => {
			await openShowcaseTab("dialog");
			await expectTooltip(
				page.getByText("Hover or press for tooltip"),
				"Tooltip content",
			);
			await expect(page.getByRole("tooltip")).toBeVisible();
			await expectScreenshotWithSchemes("hover", {
				locator: page.getByRole("tooltip"),
				pixelsPreset: "surface",
				shift: 6,
				hideStickyMenu: true,
			});
		},
	);

	test(
		"Open date picker",
		onlyOn.biggest,
		async ({
			page,
			openShowcaseTab,
			dateInput,
			fillDate,
			modal,
			expectScreenshotWithSchemes,
		}) => {
			await openShowcaseTab("inputs");
			const date = dateInput().first();
			await fillDate(date, Temporal.PlainDate.from("2024-02-29"));
			await date.click();
			await page.mouse.move(0, 0);
			await expectScreenshotWithSchemes("calendar", {
				locator: modal(),
				hideStickyMenu: true,
				pixelsPreset: "surface",
				shift: 12,
			});
		},
	);

	test("Confirm dialog", async ({
		page,
		openShowcaseTab,
		modal,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab("dialog");
		await page.getByRole("button", { name: "Discard changes" }).click();
		await expectScreenshotWithSchemes("confirm", {
			locator: modal(),
			pixelsPreset: "surface",
			shift: 12,
			hideStickyMenu: true,
		});
	});

	test(
		"Stacked toasts with a long message",
		onlyOn.biggest,
		async ({ openShowcaseTab, page, toast, expectScreenshotWithSchemes }) => {
			await openShowcaseTab("dialog");
			await page.getByRole("button", { name: "Success" }).click();
			await page.getByRole("button", { name: "Reminder" }).click();
			await expect(toast).toHaveCount(2);
			const options = {
				locator: toast,
				hideStickyMenu: true,
			} as const;
			await expectScreenshotWithSchemes("toast-stack", options);
			await toast.filter({ hasText: "Reminder" }).hover();
			await expectScreenshotWithSchemes("toast-expanded", {
				...options,
				expandPixels: 6,
				shift: -6,
			});
		},
	);

	test("Active loading overlay", async ({
		openShowcaseTab,
		showcaseSection,
		loader,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab("dialog");
		const overlay = showcaseSection("Overlay");
		await overlay.getByRole("switch").press("Space");
		await expect(overlay.locator(loader)).toBeVisible();
		await expectScreenshotWithSchemes("overlay-loading", {
			locator: overlay,
			expandPixels: 12,
			hideStickyMenu: true,
		});
	});

	test(
		"Autocomplete with no matches",
		onlyOn.biggest,
		async ({ openShowcaseTab, page, modal, expectScreenshotWithSchemes }) => {
			await openShowcaseTab("inputs");
			await page.getByRole("combobox", { name: "Fruit" }).fill("Mango");
			await expectScreenshotWithSchemes("autocomplete-empty", {
				locator: modal(),
				pixelsPreset: "surface",
				shift: 6,
				hideStickyMenu: true,
			});
		},
	);

	for (const title of ["Success", "Warning", "Error"] as const) {
		test(
			`${title} toast`,
			onlyOn.biggest,
			async ({ openShowcaseTab, page, toast, expectScreenshotWithSchemes }) => {
				await openShowcaseTab("dialog");
				await page.getByRole("button", { name: title, exact: true }).click();
				await expectScreenshotWithSchemes(`toast/${title.toLowerCase()}`, {
					locator: toast,
					pixelsPreset: "overlay",
					hideStickyMenu: true,
					shift: -2,
				});
			},
		);
	}

	test("Expanded accordion", async ({
		openShowcaseTab,
		showcaseSection,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab("misc");
		const accordion = showcaseSection("Accordion");
		await accordion.getByRole("button", { name: "First" }).click();
		await expectScreenshotWithSchemes("accordion-expanded", {
			locator: accordion,
			hideStickyMenu: true,
		});
	});
});

test.describe("Focus", onlyOn.biggest, () => {
	test("Pressable card keyboard focus and activation", async ({
		openShowcaseTab,
		page,
		showcaseSection,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab("misc");
		const card = showcaseSection("Card").getByRole("button");
		await card.press("Shift+Tab");
		await page.keyboard.press("Tab");
		await expect(card).toBeFocused();
		await expectScreenshotWithSchemes("card", {
			locator: card,
			pixelsPreset: "surface",
			shift: 12,
			expandPixels: 5,
			hideStickyMenu: true,
		});
		await card.press("Enter");
		await expect(card).toHaveText("Dinner for four");
	});

	for (const [tab, title, role, name, wrapper, options] of [
		["buttons", "Button", "button", "Primary", undefined, { shift: -5 }],
		["links", "Link", "link", "Login link"],
		[
			"inputs",
			"Input",
			"textbox",
			"primary",
			(page: Page) => page.getByTestId("input-wrapper"),
			{ pixelsPreset: "input", shift: 10 },
		],
		[
			"toggles",
			"Checkbox",
			"checkbox",
			"Unchecked",
			(page: Page) => page.locator("label"),
		],
		[
			"toggles",
			"Switch",
			"switch",
			"md switch",
			(page: Page) => page.locator("label"),
		],
		[
			"dialog",
			"Select",
			"button",
			"Choose fruit",
			undefined,
			{ pixelsPreset: "input", shift: 10 },
		],
	] as const) {
		test(`${title} keyboard focus ring`, async ({
			page,
			openShowcaseTab,
			expectScreenshotWithSchemes,
		}) => {
			await openShowcaseTab(tab);
			const control = page.getByRole(role, { name });
			await control.focus();
			await expectScreenshotWithSchemes(title.toLowerCase(), {
				locator: wrapper?.(page).filter({ has: control }) ?? control,
				...options,
				expandPixels: 5,
				hideStickyMenu: true,
			});
		});
	}

	test("Keyboard focus on an overflowing tab", async ({
		openShowcaseTab,
		page,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab("links");
		const panel = page.getByRole("tabpanel", { name: "Links" });
		await panel.getByRole("tab", { name: "Recent" }).press("End");
		const last = panel.getByRole("tab", { name: "Archived receipts" });
		await expect(last).toBeFocused();
		// Chromium rounds the scroll position to a whole pixel.
		await expect(last).toBeInViewport({ ratio: 0.999 });
		await expect(panel.getByText("Selected: Archived receipts")).toBeVisible();
		await expectScreenshotWithSchemes("last-tab", {
			locator: panel.getByRole("tablist"),
			expandPixels: 4,
			hideStickyMenu: true,
		});
	});
});

test("Image cropper with a loaded image", async ({
	page,
	openShowcaseTab,
	showcaseSection,
	expectScreenshotWithSchemes,
}) => {
	await openShowcaseTab("misc");
	const cropper = showcaseSection("Image Cropper");
	const chooser = page.waitForEvent("filechooser");
	await cropper.getByRole("button", { name: "Choose image to crop" }).click();
	const fileChooser = await chooser;
	await fileChooser.setFiles(
		path.resolve(
			import.meta.dirname,
			"../../../../../apps/mobile/assets/app-icon.png",
		),
	);
	await cropper.scrollIntoViewIfNeeded();
	await expectScreenshotWithSchemes("image-cropper", {
		locator: cropper,
		hideStickyMenu: true,
	});
});

test(
	"Reveal password and hide it again",
	onlyOn.biggest,
	async ({ openShowcaseTab, page, expectScreenshotWithSchemes }) => {
		await openShowcaseTab("inputs");
		const password = page.getByLabel("Password type");
		const wrapper = page.getByTestId("input-wrapper").filter({ has: password });
		await wrapper.getByRole("button", { name: "Show password" }).click();
		await expect(password).toHaveAttribute("type", "text");
		await page.mouse.move(0, 0);
		await expectScreenshotWithSchemes("password-visible", {
			locator: wrapper,
			pixelsPreset: "input",
			shift: 10,
			hideStickyMenu: true,
		});
		await wrapper.getByRole("button", { name: "Hide password" }).press("Space");
		await expect(password).toHaveAttribute("type", "password");
	},
);
