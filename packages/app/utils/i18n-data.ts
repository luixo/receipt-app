import { getDomain } from "@oxiul/i18n";
import type adminEn from "@ra/web/public/locales/en/admin.json";
import type botEn from "@ra/web/public/locales/en/bot.json";
import type debtsEn from "@ra/web/public/locales/en/debts.json";
import type defaultEn from "@ra/web/public/locales/en/default.json";
import type emailEn from "@ra/web/public/locales/en/email.json";
import type loginEn from "@ra/web/public/locales/en/login.json";
import type peersEn from "@ra/web/public/locales/en/peers.json";
import type receiptsEn from "@ra/web/public/locales/en/receipts.json";
import type registerEn from "@ra/web/public/locales/en/register.json";
import type resetPasswordEn from "@ra/web/public/locales/en/reset-password.json";
import type settingsEn from "@ra/web/public/locales/en/settings.json";
import type userEn from "@ra/web/public/locales/en/user.json";
import type voidUserEn from "@ra/web/public/locales/en/void-user.json";
import type adminRu from "@ra/web/public/locales/ru/admin.json";
import type botRu from "@ra/web/public/locales/ru/bot.json";
import type debtsRu from "@ra/web/public/locales/ru/debts.json";
import type defaultRu from "@ra/web/public/locales/ru/default.json";
import type emailRu from "@ra/web/public/locales/ru/email.json";
import type loginRu from "@ra/web/public/locales/ru/login.json";
import type peersRu from "@ra/web/public/locales/ru/peers.json";
import type receiptsRu from "@ra/web/public/locales/ru/receipts.json";
import type registerRu from "@ra/web/public/locales/ru/register.json";
import type resetPasswordRu from "@ra/web/public/locales/ru/reset-password.json";
import type settingsRu from "@ra/web/public/locales/ru/settings.json";
import type userRu from "@ra/web/public/locales/ru/user.json";
import type voidUserRu from "@ra/web/public/locales/ru/void-user.json";

export type { Language, Namespace } from "@oxiul/i18n";

export type Resources = {
	default: typeof defaultEn;
	settings: typeof settingsEn;
	user: typeof userEn;
	admin: typeof adminEn;
	login: typeof loginEn;
	receipts: typeof receiptsEn;
	register: typeof registerEn;
	"reset-password": typeof resetPasswordEn;
	"void-user": typeof voidUserEn;
	peers: typeof peersEn;
	debts: typeof debtsEn;
	email: typeof emailEn;
	bot: typeof botEn;
};

declare module "@oxiul/i18n" {
	// oxlint-disable-next-line typescript/consistent-type-definitions
	interface Register {
		canonicalResource: Resources;
		resources: [
			{
				default: typeof defaultRu;
				settings: typeof settingsRu;
				user: typeof userRu;
				admin: typeof adminRu;
				login: typeof loginRu;
				receipts: typeof receiptsRu;
				register: typeof registerRu;
				"reset-password": typeof resetPasswordRu;
				"void-user": typeof voidUserRu;
				peers: typeof peersRu;
				debts: typeof debtsRu;
				email: typeof emailRu;
				bot: typeof botRu;
			},
		];
		languages: ["en", "ru"];
		baseLanguage: "en";
		defaultNamespace: "default";
	}
}

export const i18nDomain = getDomain({
	baseLanguage: "en",
	languages: { en: true, ru: true },
	defaultNamespace: "default",
	namespaces: {
		default: true,
		settings: true,
		user: true,
		admin: true,
		login: true,
		receipts: true,
		register: true,
		"reset-password": true,
		"void-user": true,
		peers: true,
		debts: true,
		email: true,
		bot: true,
	},
});

export const { baseLanguage, isLanguage, languages } = i18nDomain;
