import type { I18nContext, ResourceFetcher } from "@oxiul/i18n";
import { createI18nContext as createOxiulI18nContext } from "@oxiul/i18n";
import { environmentManager } from "@tanstack/react-query";
import type { i18n as I18n, PostProcessorModule } from "i18next";
import { capitalize, unique } from "remeda";
import { z } from "zod";

import type { TRPCError } from "~app/trpc";

import type { Language } from "./i18n-data";
import { baseLanguage, i18nDomain, isLanguage } from "./i18n-data";

export const validatorLocales: Record<
	Language,
	// oxlint-disable-next-line typescript/consistent-type-imports
	() => Promise<typeof import("zod/v4/locales/en.js")>
> = {
	en: () => import("zod/v4/locales/en.js"),
	ru: () => import("zod/v4/locales/ru.js"),
};

const translateValidatorMessage = ({
	instance,
	key,
	params: { target, ...rest },
	language,
}: {
	instance: I18n;
	key: string;
	params: Record<string, unknown>;
	language: Language;
}) =>
	instance.t(key, {
		...rest,
		target:
			typeof target === "string"
				? instance.t(target, { lng: language, defaultValue: target })
				: target,
		lng: language,
		defaultValue: key,
	});

export const getValidatorMessageFactory =
	(instance: I18n, language: Language) =>
	(issue: { code: string; params?: Record<string, unknown> }) => {
		const { i18nKey, ...params } = issue.params ?? {};
		if (typeof i18nKey !== "string") {
			return;
		}
		if (instance.exists(i18nKey, { lng: language })) {
			return capitalize(
				translateValidatorMessage({ instance, key: i18nKey, params, language }),
			);
		}
		if (instance.exists(i18nKey, { lng: baseLanguage })) {
			return translateValidatorMessage({
				instance,
				key: i18nKey,
				params,
				language: baseLanguage,
			});
		}
	};

const configureValidator = async (instance: I18n, language: Language) => {
	const { default: locale } = await validatorLocales[language]();
	z.config({
		...locale(),
		customError: getValidatorMessageFactory(instance, language),
	});
};

export const configureI18nContext = (context: I18nContext) => {
	// oxlint-disable-next-line no-underscore-dangle
	const instance = context._instance;
	instance.use({
		type: "postProcessor",
		name: "capitalize",
		process: (value, key) => {
			const firstKey = Array.isArray(key) ? key[0] : key;
			if (
				firstKey?.startsWith("toasts") &&
				["success", "error", "mutate"].some((suffix) =>
					firstKey.endsWith(suffix),
				)
			) {
				return capitalize(value);
			}
			return value;
		},
	} satisfies PostProcessorModule);
	context.on("init", () => {
		instance.services.formatter?.add("uniqueErrors", (errors: TRPCError[]) =>
			unique(errors.map((error) => error.message)).join("\n"),
		);
	});
	if (!environmentManager.isServer()) {
		context.on("init", () => {
			if (isLanguage(instance.language)) {
				void configureValidator(instance, instance.language);
			}
		});
		context.on("changeLanguage", (language) => {
			void configureValidator(instance, language);
		});
	}
	return context;
};

export const createI18nContext = (backend?: ResourceFetcher) =>
	configureI18nContext(createOxiulI18nContext({ domain: i18nDomain, backend }));
