import type { Language } from "@oxiul/i18n";
import { getDomain } from "@oxiul/i18n";

const dictionaryEn = {
	authorization: {
		button: "authorize",
		success:
			"Your account is linked! Send me a receipt photo to add it, or ask, “What do I owe?”",
		warning: "Tap “authorize” next to the message field to link your account.",
	},
	newChat: "Started a fresh conversation 👋",
	error: {
		somethingWentWrong:
			"Something went wrong while processing your request. Please check the result before trying again.",
	},
	chat: {
		stepLimits: "I reached the step limit before finishing.",
		checkChanges:
			"Changes may already have been saved. Check the app before trying again.",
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
		button: "авторизоваться",
		success:
			"Аккаунт привязан! Пришлите фото чека, чтобы добавить его, или спросите: «Сколько я должен?»",
		warning:
			"Нажмите «авторизоваться» рядом с полем сообщения, чтобы привязать аккаунт.",
	},
	newChat: "Начинаем новый чат 👋",
	error: {
		somethingWentWrong:
			"Что-то сломалось в процессе выполнения вашего запроса. Пожалуйста, попробуйте еще раз.",
	},
	chat: {
		stepLimits: "Слишком много шагов за один запрос.",
		checkChanges:
			"Изменения могли уже сохраниться. Проверьте их в приложении, прежде чем повторять запрос.",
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
