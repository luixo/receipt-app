/// <reference types="vite/client" />

import type { BackendRequest, I18nContext } from "@oxiul/i18n";
import { createIsomorphicFn } from "@tanstack/react-start";
import type { ParseKeys } from "i18next";
// oxlint-disable-next-line import/no-nodejs-modules
import { fileURLToPath } from "node:url";

const getLocalePrefix = createIsomorphicFn()
	.server(() => fileURLToPath(new URL("../../public/", import.meta.url)))
	.client(() => "/");

export const getLocalePath = ({ language, namespace }: BackendRequest) =>
	`${getLocalePrefix()}locales/${language}/${namespace}.json`;

type TitleKey<T extends ParseKeys> = T extends `titles.${infer X}` ? X : never;

export const getTitle = (
	i18nContext: I18nContext,
	pageKey: TitleKey<ParseKeys>,
	params?: Record<string, unknown>,
) => {
	const t = i18nContext.getTranslation();
	return t("titles.template", { page: t(`titles.${pageKey}`, params ?? {}) });
};
