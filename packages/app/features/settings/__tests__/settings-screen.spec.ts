import { TRPCError } from "@trpc/server";

import {
	SELECTED_COLOR_MODE_STORE_NAME,
	SYSTEM_COLOR_MODE_STORE_NAME,
	themes,
} from "~app/utils/store/color-modes";
import { LANGUAGE_STORE_NAME } from "~app/utils/store/language";
import { LIMIT_STORE_NAME } from "~app/utils/store/limit";
import { REGIONAL_FORMATS_STORE_NAME } from "~app/utils/store/regional-formats";
import { SETTINGS_STORE_NAME } from "~app/utils/store/settings";
import { expect } from "~tests/frontend/fixtures";

import { test } from "./utils";

test.use({ freezeBrowserTime: false });

test("Theme picker preserves the selection on reload", async ({
	page,
	api,
}) => {
	await api.mockUtils.authPage();
	api.mockFirst("userSettings.get", { manualAcceptDebts: false });
	await page.navigate({ to: "/settings" });
	const picker = page.getByRole("group", { name: "Theme" });
	const expand = picker.getByRole("button", { name: "Show theme controls" });
	const select = picker.getByRole("combobox", { name: "Theme" });
	const toggle = picker.getByRole("button", { name: "Toggle dark mode" });
	const panel = page.getByRole("main");
	await page.emulateMedia({ colorScheme: "light" });
	await expand.click();
	await expect(select).toHaveValue("regular");
	await toggle.click();
	for (const name of ["decker", "macpaint"]) {
		await select.selectOption(name);
		await expect(page.locator("html")).toHaveAttribute("data-skin", name);
		await page.reload();
		await expand.click();
		await expect(select).toHaveValue(name);
		await expect(panel).toHaveCSS("background-color", "rgb(16, 16, 16)");
		await expect(page.locator("body")).toHaveCSS(
			"background-color",
			"rgb(255, 203, 33)",
		);
	}
	await toggle.click();
	await expect(panel).toHaveCSS("background-color", "rgb(255, 255, 255)");
	await select.selectOption("regular");
	await expect(page.locator("html")).not.toHaveAttribute("data-skin");
});

test("Floating picker cycles through every theme and minimizes", async ({
	api,
	page,
}) => {
	api.mockUtils.noAuthPage();
	await page.setViewportSize({ width: 320, height: 500 });
	await page.navigate({ to: "/login" });
	const picker = page.getByRole("group", { name: "Theme" });
	const expand = picker.getByRole("button", { name: "Show theme controls" });
	const select = picker.getByRole("combobox");
	await expand.click();
	for (const name of themes.slice(1)) {
		await picker.getByRole("button", { name: "Next theme" }).click();
		await expect(select).toHaveValue(name);
		await expect(picker).toBeInViewport({ ratio: 1 });
		await expect(page.locator("html")).toHaveAttribute("data-skin", name);
	}
	await picker.getByRole("button", { name: "Minimize theme controls" }).click();
	await expect(select).toBeHidden();
	await expand.click();
	const lastTheme = themes.at(-1) ?? "regular";
	await expect(select).toHaveValue(lastTheme);
	await picker.getByRole("button", { name: "Next theme" }).click();
	await expect(select).toHaveValue("regular");
	await picker.getByRole("button", { name: "Previous theme" }).click();
	await expect(select).toHaveValue(lastTheme);
});

test.describe("Language", () => {
	test("user can switch language", async ({
		page,
		api,
		languageSelectButton,
		showResolvedDebtsSwitch,
		cookieManager,
	}) => {
		await api.mockUtils.authPage();
		api.mockFirst("userSettings.get", { manualAcceptDebts: false });
		await page.navigate({ to: "/settings" });
		await expect(languageSelectButton).toHaveText("English");
		const toggle = showResolvedDebtsSwitch.getByRole("switch");
		await expect(toggle).toHaveAccessibleName("Show resolved debts");
		await expect(page.getByRole("heading", { level: 1 })).toHaveText(
			"Settings",
		);
		expect(await cookieManager.getCookie(LANGUAGE_STORE_NAME)).toBeUndefined();
		await expect
			.poll(() => cookieManager.getCookie(REGIONAL_FORMATS_STORE_NAME))
			.toMatchObject({
				httpOnly: false,
				path: "/",
				sameSite: "Strict",
				secure: true,
			});
		const formats = await cookieManager.getCookie(REGIONAL_FORMATS_STORE_NAME);
		expect(JSON.parse(decodeURIComponent(formats?.value ?? "null"))).toEqual({
			locale: "en-US",
			timezone: "America/Los_Angeles",
		});

		await languageSelectButton.click();
		await page.getByRole("option", { name: "Русский", exact: true }).click();
		await expect(languageSelectButton).toHaveText("Русский");
		await expect(toggle).toHaveAccessibleName("Нулевые долги");
		await expect(page.getByRole("heading", { level: 1 })).toHaveText(
			"Настройки",
		);

		expect(await cookieManager.getCookie(LANGUAGE_STORE_NAME)).toMatchObject({
			value: "ru",
			httpOnly: false,
			path: "/",
			sameSite: "Strict",
			secure: true,
		});
		const afterChange = await cookieManager.getCookie(
			REGIONAL_FORMATS_STORE_NAME,
		);
		expect(afterChange?.value).toBe(formats?.value);

		await page.reload();
		await expect(languageSelectButton).toHaveText("Русский");
		await expect(page.getByRole("heading", { level: 1 })).toHaveText(
			"Настройки",
		);
	});
});

test.describe("Color mode", () => {
	test("switch overrides the system and switches back to following it", async ({
		api,
		colorModeButton,
		html,
		page,
		icon,
		cookieManager,
	}) => {
		await api.mockUtils.authPage();
		api.mockFirst("userSettings.get", { manualAcceptDebts: false });
		const moonIcon = colorModeButton.filter({
			has: icon("moon"),
		});
		const sunIcon = colorModeButton.filter({
			has: icon("sun"),
		});

		await page.navigate({ to: "/settings" });
		await page.emulateMedia({ colorScheme: "light" });
		await expect(moonIcon).toBeVisible();
		await expect(sunIcon).toBeHidden();
		await expect(html).toHaveAttribute("data-theme", "light");
		expect(
			await cookieManager.getCookie(SELECTED_COLOR_MODE_STORE_NAME),
		).toBeUndefined();

		await colorModeButton.click();

		await expect(moonIcon).toBeHidden();
		await expect(sunIcon).toBeVisible();
		await expect(html).toHaveAttribute("data-theme", "dark");
		expect(
			await cookieManager.getCookie(SELECTED_COLOR_MODE_STORE_NAME),
		).toMatchObject({
			value: "dark",
			httpOnly: false,
			path: "/",
			sameSite: "Strict",
			secure: true,
		});

		await page.reload();
		await expect(moonIcon).toBeHidden();
		await expect(sunIcon).toBeVisible();
		await expect(html).toHaveAttribute("data-theme", "dark");

		await page.emulateMedia({ colorScheme: "dark" });
		await expect
			.poll(() => cookieManager.getCookie(SYSTEM_COLOR_MODE_STORE_NAME))
			.toMatchObject({ value: "dark" });
		await expect(html).toHaveAttribute("data-theme", "dark");
		expect(
			await cookieManager.getCookie(SELECTED_COLOR_MODE_STORE_NAME),
		).toMatchObject({ value: "dark" });

		await page.emulateMedia({ colorScheme: "light" });
		await expect
			.poll(() => cookieManager.getCookie(SYSTEM_COLOR_MODE_STORE_NAME))
			.toMatchObject({ value: "light" });
		await expect(html).toHaveAttribute("data-theme", "dark");

		await colorModeButton.click();
		await expect(moonIcon).toBeVisible();
		await expect(sunIcon).toBeHidden();
		await expect(html).toHaveAttribute("data-theme", "light");
		expect(
			await cookieManager.getCookie(SELECTED_COLOR_MODE_STORE_NAME),
		).toBeUndefined();
		await page.emulateMedia({ colorScheme: "dark" });
		await expect(html).toHaveAttribute("data-theme", "dark");
		await expect(moonIcon).toBeHidden();
		await expect(sunIcon).toBeVisible();
		await colorModeButton.click();
		await expect(html).toHaveAttribute("data-theme", "light");
		expect(
			await cookieManager.getCookie(SELECTED_COLOR_MODE_STORE_NAME),
		).toMatchObject({ value: "light" });
	});
});

test.describe("Show resolved debts", () => {
	test("user can toggle show resolved debts, saved choice survives a reload", async ({
		api,
		showResolvedDebtsSwitch,
		cookieManager,
		page,
	}) => {
		await api.mockUtils.authPage();
		api.mockFirst("userSettings.get", { manualAcceptDebts: false });
		await page.navigate({ to: "/settings" });
		await expect(showResolvedDebtsSwitch).not.toBeChecked();
		expect(await cookieManager.getCookie(SETTINGS_STORE_NAME)).toBeUndefined();

		await showResolvedDebtsSwitch.click();
		await expect(showResolvedDebtsSwitch).toBeChecked();
		expect(await cookieManager.getCookie(SETTINGS_STORE_NAME)).toMatchObject({
			value: encodeURIComponent(JSON.stringify({ showResolvedDebts: true })),
			httpOnly: false,
			path: "/",
			sameSite: "Strict",
			secure: true,
		});

		await page.reload();
		await expect(showResolvedDebtsSwitch).toBeChecked();

		await showResolvedDebtsSwitch.click();
		await expect(showResolvedDebtsSwitch).not.toBeChecked();
	});
});

test.describe("Default limit", () => {
	test("user can change default limit, saved choice survives a reload", async ({
		page,
		api,
		limitSelectButton,
		cookieManager,
	}) => {
		await api.mockUtils.authPage();
		api.mockFirst("userSettings.get", { manualAcceptDebts: false });
		await page.navigate({ to: "/settings" });
		await expect(limitSelectButton).toHaveText("Items per page");
		expect(await cookieManager.getCookie(LIMIT_STORE_NAME)).toBeUndefined();

		await limitSelectButton.click();

		await page.getByRole("option", { name: "25", exact: true }).click();
		await expect(limitSelectButton).toHaveText("25");
		expect(await cookieManager.getCookie(LIMIT_STORE_NAME)).toMatchObject({
			value: "25",
			httpOnly: false,
			path: "/",
			sameSite: "Strict",
			secure: true,
		});

		await page.reload();
		await expect(limitSelectButton).toHaveText("25");

		await limitSelectButton.click();

		await page.getByRole("option", { name: "100", exact: true }).click();
		await expect(limitSelectButton).toHaveText("100");
	});
});

test.describe("Manually accept debts", () => {
	test("'userSettings.update' mutation success", async ({
		api,
		page,
		manualAcceptDebtsSwitch,
		snapshotQueries,
		awaitCacheKey,
		verifyToastTexts,
	}) => {
		await api.mockUtils.authPage();
		api.mockFirst("userSettings.get", { manualAcceptDebts: false });
		await page.navigate({ to: "/settings" });
		await expect(manualAcceptDebtsSwitch).not.toBeChecked();
		api.mockFirst("userSettings.update", undefined);

		await snapshotQueries(async () => {
			await manualAcceptDebtsSwitch.click();
			await awaitCacheKey("userSettings.update");
			await verifyToastTexts();
		});

		await expect(manualAcceptDebtsSwitch).toBeChecked();
	});

	test("'userSettings.update' mutation pending / error", async ({
		api,
		page,
		manualAcceptDebtsSwitch,
		manualAcceptDebtsResetButton,
		errorMessage,
		snapshotQueries,
		awaitCacheKey,
		verifyToastTexts,
		withLoader,
	}) => {
		await api.mockUtils.authPage();
		api.mockFirst("userSettings.get", { manualAcceptDebts: false });
		await page.navigate({ to: "/settings" });
		const pause = api.createPause();
		api.mockFirst("userSettings.update", async () => {
			await pause.promise;
			throw new TRPCError({
				code: "INTERNAL_SERVER_ERROR",
				message: `Mock "userSettings.update" error`,
			});
		});
		const switchWithLoader = withLoader(manualAcceptDebtsSwitch);
		await expect(switchWithLoader).toBeHidden();
		await awaitCacheKey("userSettings.get");

		await snapshotQueries(
			async () => {
				await manualAcceptDebtsSwitch.click();
				await expect(manualAcceptDebtsSwitch).toBeDisabled();
				await expect(switchWithLoader).toBeVisible();
				await awaitCacheKey("userSettings.update", { pending: 1 });
			},
			{ name: "loading" },
		);

		await snapshotQueries(
			async () => {
				pause.resolve();
				await awaitCacheKey("userSettings.update", { error: 1 });
				await verifyToastTexts(
					`Your settings update failed: Mock "userSettings.update" error`,
				);
			},
			{ name: "error" },
		);

		await expect(manualAcceptDebtsSwitch).not.toBeChecked();
		await expect(
			errorMessage(`Mock "userSettings.update" error`),
		).toBeVisible();

		await manualAcceptDebtsResetButton.click();
		await expect(errorMessage()).toBeHidden();
	});
});

test.describe("Refresh", () => {
	test("user can refresh cached data", async ({
		api,
		page,
		refreshButton,
		snapshotQueries,
	}) => {
		await api.mockUtils.authPage();
		api.mockFirst("userSettings.get", { manualAcceptDebts: false });
		await page.navigate({ to: "/settings" });

		// Refetches everything currently mounted, e.g. `userSettings.get`
		await snapshotQueries(async () => {
			await refreshButton.click();
		});
	});
});

test.describe("Version", () => {
	test("is shown", async ({ api, page }) => {
		await api.mockUtils.authPage();
		api.mockFirst("userSettings.get", { manualAcceptDebts: false });
		await page.navigate({ to: "/settings" });
		await expect(page.getByText(/Version .*/)).toBeVisible();
	});
});
