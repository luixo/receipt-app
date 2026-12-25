export type Locale = string & {
	__flavor?: "locale";
};

export const getValidLocale = (input: unknown): Locale | undefined => {
	if (typeof input !== "string" || !input || input.length > 128) {
		return undefined;
	}
	try {
		return Intl.DateTimeFormat.supportedLocalesOf(input)[0];
	} catch {
		return undefined;
	}
};
