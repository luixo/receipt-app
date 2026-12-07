/// <reference types="vite/client" />

import { getLanguageFromRequest } from "@oxiul/i18n";
import type { BackendRequest, ResourceFetcher } from "@oxiul/i18n";
import { createIsomorphicFn } from "@tanstack/react-start";
import type { ParseKeys } from "i18next";
// oxlint-disable-next-line import/no-nodejs-modules
import { fileURLToPath } from "node:url";

import { createI18nContext } from "~app/utils/i18n";
import type { I18nContext } from "~app/utils/i18n";
import { i18nDomain } from "~app/utils/i18n-data";
import { LANGUAGE_STORE_NAME } from "~app/utils/store/language";

export const getLocalePath = ({ language, namespace }: BackendRequest) =>
	`locales/${language}/${namespace}.json`;

export const getLocalePrefix = createIsomorphicFn()
	.server(() => fileURLToPath(new URL("../../public/", import.meta.url)))
	.client(() => "/");

export const createWebI18nContext = (
	headers: Headers | undefined,
	backend?: ResourceFetcher,
) => {
	const language = getLanguageFromRequest({
		domain: i18nDomain,
		headers,
		cookieName: LANGUAGE_STORE_NAME,
	});
	return createI18nContext(language, backend);
};

type TitleKey<T extends ParseKeys> = T extends `titles.${infer X}` ? X : never;
export const getTitle = (
	i18nContext: I18nContext,
	pageKey: TitleKey<ParseKeys>,
	params?: Record<string, unknown>,
) => {
	const t = i18nContext.getTranslation();
	return t("titles.template", { page: t(`titles.${pageKey}`, params ?? {}) });
};
