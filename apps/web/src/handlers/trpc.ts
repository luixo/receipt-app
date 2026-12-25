import { TRPCError, initTRPC } from "@trpc/server";
import { performance } from "node:perf_hooks";
import { isNonNullish, omit, unique } from "remeda";

import { AUTH_COOKIE } from "~app/utils/auth";
import {
	PRETEND_USER_STORE_NAME,
	pretendUserSchema,
} from "~app/utils/store/pretend-user";
import type { SessionId, UserId } from "~db/ids";
import { transformer } from "~utils/transformer";
import { queueCallFactory } from "~web/handlers/batch";
import type {
	HandlerMeta,
	NetContext,
	UnauthorizedContext,
} from "~web/handlers/context";
import { formatErrorMessage } from "~web/handlers/errors";
import {
	SESSION_REFRESH_DURATION,
	getExpirationDate,
} from "~web/handlers/session/expiration";
import { botIdentitySchema, sessionIdSchema } from "~web/handlers/validation";
import { env } from "~web/utils/env";
import {
	BOT_AUTH_HEADER,
	BOT_IDENTIFICATION_HEADER,
	BOT_LINK_USER_HEADER,
	BOT_TYPE_HEADER,
} from "~web/utils/server/bot";
import { getCookie, setCookie } from "~web/utils/server/cookies";

type ProcedureContext = UnauthorizedContext & {
	requestAuth?: Awaited<ReturnType<typeof getRequestAuth>> | TRPCError;
};

export const t = initTRPC
	.context<ProcedureContext>()
	.meta<HandlerMeta>()
	.create({
		transformer,
		errorFormatter: (opts) => {
			const { shape, error } = opts;
			return {
				...shape,
				message:
					error.code === "INTERNAL_SERVER_ERROR"
						? "Internal server error"
						: formatErrorMessage(error, shape.message),
				data: omit(shape.data, ["stack"]),
			};
		},
		defaultMeta: {
			versions: [],
			title:
				"This is title stub, please add a `.meta()` to a handler emitting this",
			description:
				"This is a description stub, please add a `.meta()` to a handler emitting this",
		},
	});

const versionMiddleware = t.middleware(
	async ({ meta, next, ctx, getRawInput }) => {
		/* c8 ignore next */
		if (meta?.versions) {
			const appVersionHeader = ctx.reqHeaders.get("x-app-version");
			const appVersion =
				appVersionHeader === null ? undefined : Number(appVersionHeader);
			if (appVersion === undefined || Number.isNaN(appVersion)) {
				return next();
			}
			const appliedVersions = meta.versions.filter(
				([maxVersion]) => appVersion < maxVersion,
			);
			if (appliedVersions.length === 0) {
				return next();
			}
			let nextInput: unknown = await getRawInput();
			for (const [maxVersion, schema] of appliedVersions) {
				const result = await schema["~standard"].validate(nextInput);
				if (result.issues) {
					throw new TRPCError({
						code: "BAD_REQUEST",
						message: `Unable to migrate input to version ${maxVersion}`,
						cause: result.issues,
					});
				}
				nextInput = result.value;
			}
			return next({ getRawInput: () => Promise.resolve(nextInput) });
		}
		/* c8 ignore start */
		return next();
		/* c8 ignore stop */
	},
);

export const unauthProcedure = t.procedure
	.use(versionMiddleware)
	.use(async ({ ctx, type, path, next }) => {
		const start = performance.now();
		const result = await next();
		const duration = performance.now() - start;
		const options = {
			path,
			type,
			durationMs: duration,
		};
		if (result.ok) {
			ctx.logger.trace("OK request timing:", options);
		} else {
			ctx.logger.trace("Non-OK request timing:", options);
		}

		return result;
	});

const assertBotAuth = (ctx: NetContext) => {
	const botAuthHeader = ctx.reqHeaders.get(BOT_AUTH_HEADER);
	if (!botAuthHeader) {
		throw new TRPCError({
			code: "UNAUTHORIZED",
			message: "No auth header provided",
		});
	}
	if (botAuthHeader !== env.BOT_AUTH_TOKEN) {
		throw new TRPCError({
			code: "UNAUTHORIZED",
			message: "Incorrect auth header",
		});
	}
};

export const botAuthProcedure = unauthProcedure.use(async ({ ctx, next }) => {
	assertBotAuth(ctx);
	return next();
});

const getAuthToken = (ctx: UnauthorizedContext) =>
	getCookie(ctx.reqHeaders.get("cookie"), AUTH_COOKIE);

const getPretendUserEmail = (ctx: NetContext): string | undefined => {
	const pretendUserString = getCookie(
		ctx.reqHeaders.get("cookie"),
		PRETEND_USER_STORE_NAME,
	);
	if (!pretendUserString) {
		return;
	}
	const peer = pretendUserSchema.parse(JSON.parse(pretendUserString));
	return peer.email;
};

const sessionKey = (token: SessionId, keepRealAuth: boolean) =>
	keepRealAuth ? `${token}/real` : token;

const queueSession = queueCallFactory<
	UnauthorizedContext,
	{ authToken: string; pretendUserEmail?: string },
	{
		realAuth: {
			userId: UserId;
			email: string;
		};
		auth: {
			userId: UserId;
			email: string;
		};
		role: string | undefined;
	}
>(
	(ctx) => async (inputs) => {
		const authTokens = unique(inputs.map(({ authToken }) => authToken));
		const pretendUserEmails = unique(
			inputs
				.map(({ pretendUserEmail }) => pretendUserEmail)
				.filter(isNonNullish),
		);
		const [sessions, pretendUsers] = await Promise.all([
			ctx.database
				.selectFrom("sessions")
				.innerJoin("users", (qb) =>
					qb.onRef("users.id", "=", "sessions.userId"),
				)
				.select([
					"sessions.userId",
					"users.email",
					"users.role",
					"sessions.expirationTimestamp",
					"sessions.sessionId",
				])
				.where((eb) =>
					eb("sessions.sessionId", "in", authTokens).and(
						"sessions.expirationTimestamp",
						">",
						Temporal.Now.zonedDateTimeISO(),
					),
				)
				.forKeyShare("sessions")
				.execute(),
			pretendUserEmails.length === 0
				? []
				: ctx.database
						.selectFrom("users")
						.where("users.email", "in", pretendUserEmails)
						.select(["users.id", "users.email"])
						.execute(),
		]);
		const sessionsOrErrors = inputs.map((input) => {
			const matchedSession = sessions.find(
				(session) => session.sessionId === input.authToken,
			);
			if (!matchedSession) {
				return new TRPCError({
					code: "UNAUTHORIZED",
					message: "Session id mismatch",
				});
			}
			const auth = {
				userId: matchedSession.userId,
				email: matchedSession.email,
			};
			const pretendUser = pretendUsers.find(
				(user) => user.email === input.pretendUserEmail,
			);
			if (
				pretendUser &&
				matchedSession.role === "admin" &&
				!ctx.reqHeaders.get("x-keep-real-auth")
			) {
				return {
					realAuth: auth,
					auth: {
						userId: pretendUser.id,
						email: pretendUser.email,
					},
					role: matchedSession.role,
				};
			}
			return {
				realAuth: auth,
				auth,
				role: matchedSession.role ?? undefined,
			};
		});
		const updateableSessions = authTokens
			.map((authToken) => {
				const matchedSession = sessions.find(
					(session) => session.sessionId === authToken,
				);
				if (!matchedSession) {
					return undefined;
				}
				const refreshSessionTimestamp =
					matchedSession.expirationTimestamp.subtract(SESSION_REFRESH_DURATION);
				if (
					Temporal.ZonedDateTime.compare(
						Temporal.Now.zonedDateTimeISO(),
						refreshSessionTimestamp,
					) < 0
				) {
					return undefined;
				}
				return {
					authToken,
					nextExpirationTimestamp: getExpirationDate(),
				};
			})
			.filter(isNonNullish);
		await ctx.database.transaction().execute(async (tx) => {
			await Promise.all(
				updateableSessions.map(
					async ({ authToken, nextExpirationTimestamp }) => {
						await tx
							.updateTable("sessions")
							.set({ expirationTimestamp: nextExpirationTimestamp })
							.where("sessionId", "=", authToken)
							.executeTakeFirst();
						setCookie(ctx, AUTH_COOKIE, authToken, {
							expires: nextExpirationTimestamp,
						});
					},
				),
			);
		});
		return sessionsOrErrors;
	},
	{
		getKey: (ctx) =>
			sessionKey(
				// The token was validated in getRequestAuth.
				// oxlint-disable-next-line typescript/no-non-null-assertion
				getAuthToken(ctx)!,
				Boolean(ctx.reqHeaders.get("x-keep-real-auth")),
			),
	},
);

export const clearSessionCache = (sessionId: SessionId) => {
	queueSession.clear(sessionKey(sessionId, false));
	queueSession.clear(sessionKey(sessionId, true));
};

const getBotAuth = async (ctx: UnauthorizedContext) => {
	assertBotAuth(ctx);
	const identity = botIdentitySchema.safeParse({
		botType: ctx.reqHeaders.get(BOT_TYPE_HEADER),
		botIdentification: ctx.reqHeaders.get(BOT_IDENTIFICATION_HEADER),
	});
	if (!identity.success) {
		throw new TRPCError({
			code: "UNAUTHORIZED",
			message: "Invalid bot identity.",
		});
	}
	const user = await ctx.database
		.selectFrom("botLinks")
		.innerJoin("users", "users.id", "botLinks.userId")
		.where("botType", "=", identity.data.botType)
		.where("botIdentification", "=", identity.data.botIdentification)
		.select(["userId", "email", "role"])
		.executeTakeFirst();
	// An in-flight tool call must not switch accounts after a relink.
	if (!user || user.userId !== ctx.reqHeaders.get(BOT_LINK_USER_HEADER)) {
		throw new TRPCError({
			code: "UNAUTHORIZED",
			message: "Bot link no longer matches.",
		});
	}
	const auth = { userId: user.userId, email: user.email };
	return {
		auth,
		realAuth: auth,
		role: user.role ?? undefined,
		authToken: null,
	};
};

export const getRequestAuth = async (
	ctx: UnauthorizedContext,
	path: string,
) => {
	if (ctx.reqHeaders.has(BOT_AUTH_HEADER)) {
		return getBotAuth(ctx);
	}
	const authToken = getAuthToken(ctx);
	if (typeof authToken !== "string" || !authToken) {
		throw new TRPCError({
			code: "UNAUTHORIZED",
			message: "No token provided",
		});
	}
	const uuidVerification = sessionIdSchema.safeParse(authToken);
	if (!uuidVerification.success) {
		throw new TRPCError({
			code: "UNAUTHORIZED",
			message: "Session id mismatch",
		});
	}
	const { realAuth, auth, role } = await queueSession({
		path,
		ctx,
		input: { authToken, pretendUserEmail: getPretendUserEmail(ctx) },
		signal: new AbortController().signal,
	});
	return { realAuth, auth, role, authToken };
};

export const authProcedure = unauthProcedure.use(
	async ({ ctx, next, path }) => {
		const authorization = ctx.requestAuth ?? (await getRequestAuth(ctx, path));
		if (authorization instanceof TRPCError) {
			throw authorization;
		}
		return next({
			ctx: {
				...ctx,
				...authorization,
				logger: ctx.logger.with({ userId: authorization.auth.userId }),
			},
		});
	},
);

export const adminProcedure = authProcedure.use(async ({ ctx, next }) => {
	if (ctx.role !== "admin") {
		throw new TRPCError({
			code: "UNAUTHORIZED",
			message: "Admin procedure is available only if you're an admin",
		});
	}
	return next({ ctx: { ...ctx, auth: ctx.realAuth } });
});
