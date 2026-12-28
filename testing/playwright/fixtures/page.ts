import type { Page as OriginalPage, Page } from "@playwright/test";
import { expect } from "@playwright/test";

import type { NavigationOptions, RouteTo } from "~app/utils/navigation";
import { fixedTime } from "~tests/frontend/consts";
import type { ExtractFixture } from "~tests/frontend/types";
import { apiCookieNames } from "~utils/mocks";
import { buildUrl } from "~utils/server/url";

import { apiFixtures as test } from "./api";

type RoutedPage = OriginalPage & {
	navigate: <K extends RouteTo>(
		target: NavigationOptions<K>,
		options?: Parameters<Page["goto"]>[1],
	) => ReturnType<OriginalPage["goto"]>;
	expectUrl: <K extends RouteTo>(
		target: NavigationOptions<K>,
		options?: Parameters<
			ReturnType<typeof expect<OriginalPage>>["toHaveURL"]
		>[1],
	) => Promise<void>;
};

export const setProxyHeaders = async (
	page: Page,
	api: ExtractFixture<typeof test>["api"],
	baseUrl = "",
) => {
	const { url, controllerId } = api.getConnection();
	await page.context().addCookies([
		{
			name: apiCookieNames.proxyPort,
			value: url.port,
			url: baseUrl,
		},
		{
			name: apiCookieNames.controllerId,
			value: controllerId,
			url: baseUrl,
		},
	]);
};

declare global {
	// external interface extension
	// oxlint-disable-next-line typescript/consistent-type-definitions
	interface Window {
		randomUUID: () => `${string}-${string}-${string}-${string}-${string}`;
	}
}

export const pageFixtures = test.extend<{
	page: RoutedPage;
	freezeBrowserTime: boolean;
}>({
	freezeBrowserTime: [true, { option: true }],
	page: async (
		{ page, javaScriptEnabled, api, baseURL, faker, freezeBrowserTime },
		use,
		testInfo,
	) => {
		const routedPage = page;
		await page.emulateMedia({ colorScheme: "light" });
		await page.exposeFunction("randomUUID", () => faker.string.uuid());
		await page.addInitScript(() => {
			crypto.randomUUID = () => window.randomUUID();
		});

		const pageAfterEach = async () => {
			if (javaScriptEnabled) {
				await page.locator("hydrated").waitFor({ state: "attached" });
			}
		};

		await page.setExtraHTTPHeaders({ "x-test-id": testInfo.testId });
		routedPage.navigate = async (target, options) => {
			if (freezeBrowserTime) {
				await page.clock.setFixedTime(fixedTime.epochMilliseconds);
			}
			await setProxyHeaders(page, api, baseURL);
			// We wait for page stream to end while simultaneously hang requests in "loading" state
			// So we consider page to be loaded when page is started loading and wait for `hydrated` mark
			// oxlint-disable-next-line eslint-js/no-restricted-syntax
			const result = page.goto(buildUrl(target), {
				waitUntil: javaScriptEnabled ? "commit" : "load",
				...options,
			});
			await pageAfterEach();
			return result;
		};
		routedPage.expectUrl = async (target, options) => {
			// This is the only place it can be used
			// oxlint-disable-next-line eslint-js/no-restricted-syntax
			await expect(page).toHaveURL(buildUrl(target), options);
		};
		const originalReload = page.reload.bind(page);
		routedPage.reload = async (options) => {
			const result = await originalReload(options);
			await pageAfterEach();
			return result;
		};

		await use(routedPage);
	},
});
