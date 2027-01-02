import { isPlainObject, mapValues } from "remeda";

import { getValidLocale } from "~app/utils/locale";
import type { StoreAdapter, StoreValues } from "~app/utils/store-data";
import { getStoreValuesFromInitialValues } from "~app/utils/store-data";
import { LANGUAGE_STORE_NAME } from "~app/utils/store/language";
import {
	REGIONAL_FORMATS_STORE_NAME,
	timezoneSchema,
} from "~app/utils/store/regional-formats";

const getRequestLocale = (header: string) => {
	let best: string | undefined = undefined;
	let quality = 0;
	for (const entry of header.split(",")) {
		const [tag, weight] = entry.trim().split(/;\s*q=/i);
		const next = Number(weight ?? 1);
		if (tag && next > quality && next <= 1) {
			const locale = getValidLocale(tag.trim());
			if (locale) {
				best = locale;
				quality = next;
			}
		}
	}
	return best;
};

const readFormats = (raw?: string) => {
	if (!raw) {
		return {};
	}
	try {
		const value: unknown = JSON.parse(raw);
		return isPlainObject(value) ? value : {};
	} catch {
		return {};
	}
};

export const getInitialStoreValues = (
	cookies: Record<string, string | undefined>,
	acceptLanguage: string,
) => {
	const saved = readFormats(cookies[REGIONAL_FORMATS_STORE_NAME]);
	const locale =
		getValidLocale(saved.locale) ??
		getValidLocale(cookies["ssrContext:locale"]) ??
		getRequestLocale(acceptLanguage) ??
		(cookies[LANGUAGE_STORE_NAME] === "ru" ? "ru-RU" : "en-US");
	return getStoreValuesFromInitialValues({
		...cookies,
		[REGIONAL_FORMATS_STORE_NAME]: JSON.stringify({
			...saved,
			locale,
			timezone:
				timezoneSchema.safeParse(saved.timezone).data ??
				cookies["ssrContext:timezone"],
		}),
	});
};

export const getStoreContext = (
	nowTimestamp: Temporal.ZonedDateTime,
	initialValues: StoreValues,
): StoreAdapter => ({
	getInitialItems: () =>
		mapValues(initialValues, (value) => JSON.stringify(value)),
	extra: { nowTimestamp },
	setItem: async (key, value) => {
		await window.cookieStore.set({
			expires: Temporal.Now.zonedDateTimeISO().add({ years: 1 })
				.epochMilliseconds,
			name: key,
			path: "/",
			sameSite: "strict",
			value: encodeURIComponent(
				typeof value === "string" ? value : JSON.stringify(value),
			),
		});
	},
	deleteItem: async (key) => {
		await window.cookieStore.delete({
			name: key,
			path: "/",
		});
	},
});
