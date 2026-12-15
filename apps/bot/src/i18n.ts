import { getDomain } from "@oxiul/i18n";
import type { Language } from "@oxiul/i18n";

const dictionaryEn = {
	authorization: {
		prompt: "Authorize to let me act on your behalf:",
		button: "🔑 Authorize",
		warning: "Please authorize first with /start",
	},
	newChat: "Started a fresh conversation 👋",
	error: {
		somethingWentWrong:
			"Something went wrong while processing your request. Please check the result before trying again.",
	},
	chat: {
		stepLimits:
			"I reached the step limit before finishing. Please check any changes before trying again.",
		unsupportedAttachment:
			"Unsupported or oversized attachment. Send an image, PDF, CSV, text file or voice note up to 10 MB.",
		allowanceOut: "You're out of monthly inference allowance.",
	},
	prompt: {
		confirmQuestion: "Should I make this change?",
	},
};

const dictionaryRu: typeof dictionaryEn = {
	authorization: {
		prompt: "Авторизуйтесь в приложении:",
		button: "🔑 Авторизоваться",
		warning: "Чтобы авторизоваться нажмите /start",
	},
	newChat: "Начинаем новый чат 👋",
	error: {
		somethingWentWrong:
			"Что-то сломалось в процессе выполнения вашего запроса. Пожалуйста, попробуйте еще раз.",
	},
	chat: {
		stepLimits:
			"Слишком много шагов за один запрос. Попробуйте задать вопрос по-другому.",
		unsupportedAttachment:
			"Неподдерживаемый или слишком большой файл. Приложените картинку, PDF, CSV, текстовый файл или голосовое размером до 10 Мб.",
		allowanceOut: "У вас закончился доступ к роботам.",
	},
	prompt: {
		confirmQuestion: "Могу применить эти изменения?",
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

export type Dictionary = ReturnType<typeof getI18n>;
