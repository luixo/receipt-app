import { createServerOnlyFn } from "@tanstack/react-start";
import { parseCookie, stringifySetCookie } from "cookie";

import type { UnauthorizedContext } from "~web/handlers/context";
import { getOptions } from "~web/utils/cookies";
import type { CookieOptions } from "~web/utils/cookies";

export const getCookie = createServerOnlyFn(
	(cookieHeader: string | null, cookieName: string): string | undefined =>
		parseCookie(cookieHeader ?? "")[cookieName],
);

export const setCookie = createServerOnlyFn(
	(
		{ resHeaders }: Pick<UnauthorizedContext, "resHeaders">,
		cookieName: string,
		cookieValue: string,
		opts: CookieOptions,
	) => {
		const newCookie = stringifySetCookie({
			name: cookieName,
			value: cookieValue,
			...getOptions(opts),
		});
		resHeaders.set("Set-Cookie", newCookie);
	},
);

export const resetCookie = createServerOnlyFn((cookieName: string) =>
	stringifySetCookie({
		name: cookieName,
		value: undefined,
		...getOptions({ expires: Temporal.Now.zonedDateTimeISO() }),
	}),
);
