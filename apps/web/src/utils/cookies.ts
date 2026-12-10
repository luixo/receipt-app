import type { SerializeOptions } from "cookie";

export const decodeCookie = (cookie: string) => {
	try {
		return decodeURIComponent(cookie);
	} catch {
		return cookie;
	}
};

const DEFAULT_SET_COOKIE_OPTIONS: SerializeOptions = {
	httpOnly: true,
	path: "/",
	sameSite: "strict",
	secure: true,
};

export type CookieOptions = Omit<SerializeOptions, "expires"> & {
	expires: Temporal.ZonedDateTime;
};

export const getOptions = ({ expires, ...opts }: CookieOptions) => ({
	...DEFAULT_SET_COOKIE_OPTIONS,
	// It seems to be the simplest way to comply with the library
	// oxlint-disable-next-line eslint-js/no-restricted-syntax
	expires: new Date(expires.toInstant().epochMilliseconds),
	...opts,
});
