import { toolDefinition } from "@tanstack/ai";
import { fold, zx } from "@traversable/zod";
import { getUntypedClient } from "@trpc/client";
import type {
	Procedure,
	ProcedureType,
} from "@trpc/server/unstable-core-do-not-import";
import { entries, mapValues } from "remeda";
import { z } from "zod";

import type { TRPCKey } from "~app/trpc";
import type { BotLink } from "~db/types.gen";
import type { TemporalMapping } from "~utils/temporal";
import { temporalClasses, temporalSchemas } from "~utils/temporal";
import { transformer } from "~utils/transformer";
import { router as appRouter } from "~web/handlers";
import type { HandlerMeta } from "~web/handlers/context";
import { getBotLinkHeaders } from "~web/utils/server/bot";
import { getServerTrpcClient } from "~web/utils/trpc";

import { env } from "./env";

export type ToolContext = { link: BotLink };

type TypedProcedure = Procedure<
	ProcedureType,
	{ meta: HandlerMeta; input: unknown; output: unknown }
>;

const coreHandlers = new Set<TRPCKey>([
	"user.get",
	"peers.suggest",
	"peers.get",
	"debts.getAllPeer",
	"debts.add",
	"receipts.add",
]);

const forbiddenHandlers = new Set<TRPCKey>([
	"user.changeAvatar",
	"user.resendEmail",
	"user.changePassword",
	"user.logout",
	"auth.confirmEmail",
	"auth.login",
	"auth.register",
	"auth.resetPassword",
	"auth.voidUser",
	"bot.getAuthorization",
	"bot.getUsage",
	"bot.addUsage",
	"utils.ping",
	"sessions.cleanup",
]);

const isoInputShapes = {
	plainDate: z.iso.date(),
	plainTime: z.iso.time({ precision: 3 }),
	plainDateTime: z.iso.datetime({ local: true, precision: 3 }),
	zonedDateTime: z.string().meta({
		description: "ISO 8601 date-time including an IANA time-zone annotation",
		examples: ["2026-09-05T12:30:00.000+00:00[UTC]"],
	}),
} satisfies Record<keyof TemporalMapping, z.ZodType>;

const isoInputSchemas = mapValues(isoInputShapes, (inputSchema, key) =>
	z.codec(inputSchema, temporalSchemas[key], {
		decode: (input) => temporalClasses[key].from(input),
		encode: (value) => value.toString(),
	}),
) as {
	[K in keyof TemporalMapping]: z.ZodCodec<
		(typeof isoInputShapes)[K],
		(typeof temporalSchemas)[K]
	>;
};

const replacements = new Map<z.ZodType, z.ZodType>(
	entries(temporalSchemas).map(([key, schema]) => [
		schema,
		isoInputSchemas[key],
	]),
);

// oxlint-disable no-underscore-dangle
const replaceSchema = fold<z.ZodType>((untypedInput) => {
	const input = untypedInput as unknown as z.ZodType;
	switch (true) {
		case zx.tagged("bigint")(input):
			return z.codec(
				z
					.string()
					.regex(/^-?\d{1,19}$/)
					.describe(
						"Integer minor units as a string, e.g. 1234 for USD 12.34.",
					),
				z.bigint(),
				{ decode: BigInt, encode: String },
			);
		case zx.tagged("pipe")<z.ZodType>(input):
			return input._zod.def.in;
		case zx.tagged("custom")(input): {
			const replacement = replacements.get(input);
			if (!replacement) {
				throw new Error(
					"Expected to have a replacement for a given custom input",
				);
			}
			return z.clone(replacement, replacement._zod.def);
		}
		default:
			return z.clone(input, input._zod.def);
	}
});

export const tools = entries(appRouter._def.procedures).flatMap((entry) => {
	const [path, procedure] = entry as unknown as [TRPCKey, TypedProcedure];
	const { type } = procedure._def;
	if (forbiddenHandlers.has(path) || type === "subscription") {
		return [];
	}
	const [inputSchema] = procedure._def.inputs;
	const { description } = procedure.meta;
	return toolDefinition({
		name: path.replaceAll(".", "_"),
		lazy: !coreHandlers.has(path),
		description:
			type === "mutation"
				? `MUTATION: ${description} Ask the user for explicit confirmation before calling this tool.`
				: description,
		inputSchema: inputSchema
			? replaceSchema(inputSchema as unknown as z.ZodType)
			: undefined,
		metadata: { type },
	}).server<ToolContext>(async (input, { context, abortSignal }) => {
		const client = getUntypedClient(
			getServerTrpcClient({
				url: env.API_BASE_URL ?? env.WEB_BASE_URL,
				source: "bot-as-user",
				headers: getBotLinkHeaders(env.BOT_AUTH_TOKEN, context.link),
			}),
		);
		const result = await client[type](path, input, { signal: abortSignal });
		return transformer.serialize(result).json;
	});
});
