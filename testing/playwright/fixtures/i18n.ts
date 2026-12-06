import { test } from "@playwright/test";
import fs from "node:fs/promises";
import url from "node:url";

import { baseLanguage } from "~app/utils/i18n-data";
import type { Language, Namespace, Resources } from "~app/utils/i18n-data";
import { LANGUAGE_STORE_NAME } from "~app/utils/store/language";

type Fixtures = {
	setLanguageCookie: (language: Language) => Promise<void>;
	changeLanguage: (language: Language) => Promise<void>;
	getLanguages: () => Promise<Language[]>;
	getNamespaces: (language?: Language) => Promise<Namespace[]>;
	getI18nResource: <N extends Namespace>(
		language: Language,
		namespace: N,
	) => Promise<Resources[N]>;
};

export const i18nFixtures = test.extend<Fixtures>({
	setLanguageCookie: async ({ page, baseURL }, use) => {
		await use(async (language) => {
			await page.context().addCookies([
				{
					name: LANGUAGE_STORE_NAME,
					value: language,
					url: baseURL,
				},
			]);
		});
	},
	changeLanguage: async ({ page }, use) => {
		await use(async (language) => {
			await page.evaluate(async (nextLanguage) => {
				const { i18n } = window;
				if (!i18n) {
					throw new Error("Expected to have i18n in window");
				}
				await i18n.changeLanguage(nextLanguage);
			}, language);
		});
	},
	getLanguages: async ({ page }, use) => {
		await use(async () => {
			const languages = await page.evaluate(() => {
				const { i18n } = window;
				if (!i18n) {
					throw new Error("Expected to have i18n in window");
				}
				// oxlint-disable-next-line no-restricted-properties
				return Object.keys(i18n.store.data) as Language[];
			}, []);
			return languages;
		});
	},
	getNamespaces: async ({ page }, use) => {
		await use(async (overrideLanguage) => {
			const language = overrideLanguage || baseLanguage;
			const namespaces = await page.evaluate(
				([languageInner]) => {
					const { i18n } = window;
					if (!i18n) {
						throw new Error("Expected to have i18n in window");
					}
					// oxlint-disable-next-line no-restricted-properties
					return Object.keys(
						i18n.store.data[languageInner] ?? {},
					) as Namespace[];
				},
				[language] as const,
			);
			return namespaces.toSorted();
		});
	},
	getI18nResource: async ({}, use) => {
		await use(async (language, namespace) => {
			const resource = await fs.readFile(
				url.fileURLToPath(
					new URL(
						`../../../apps/web/public/locales/${language}/${namespace}.json`,
						import.meta.url,
					).toString(),
				),
			);
			return JSON.parse(
				resource.toString("utf8"),
			) as Resources[typeof namespace];
		});
	},
});
