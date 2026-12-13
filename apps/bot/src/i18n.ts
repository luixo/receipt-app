import { getDomain } from "@oxiul/i18n";
import type { Language } from "@oxiul/i18n";

const dictionaryEn = {
	authorization: {
		prompt: "Authorize to let me act on your behalf:",
		button: "🔑 Authorize",
	},
	error: {
		somethingWentWrong:
			"Something went wrong while processing your request. Please check the result before trying again.",
	},
};

const dictionaryRu: typeof dictionaryEn = {
	authorization: {
		prompt: "Авторизуйтесь в приложении:",
		button: "🔑 Авторизоваться",
	},
	error: {
		somethingWentWrong:
			"Что-то сломалось в процессе выполнения вашего запроса. Пожалуйста, попробуйте еще раз.",
	},
};

const domain = getDomain({
	baseLanguage: "en",
	languages: { en: true, ru: true },
	defaultNamespace: "default",
	// @ts-expect-error We'll figure out multiple i18n domains later
	namespaces: { default: true },
});

const dictionaries: Record<Language, typeof dictionaryEn> = {
	en: dictionaryEn,
	ru: dictionaryRu,
};

export const getI18n = (languageRaw: string = domain.baseLanguage) => {
	try {
		const { language } = new Intl.Locale(languageRaw);
		if (domain.isLanguage(language)) {
			return dictionaries[language];
		}
		return dictionaries[domain.baseLanguage];
	} catch {
		return dictionaries[domain.baseLanguage];
	}
};
