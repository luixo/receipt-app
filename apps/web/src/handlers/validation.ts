import { TRPCError } from "@trpc/server";
import { z } from "zod";

import type { CurrencyCode } from "~app/utils/currency";
import { flavored } from "~app/utils/validation";
import type {
	BotIdentification,
	DebtId,
	ReceiptId,
	ReceiptItemId,
	SessionId,
} from "~db/ids";
import { isCurrencyCode } from "~utils/currency-data";

export const parseOrBadRequest = <T>(schema: z.ZodType<T>, value: unknown) => {
	const result = schema.safeParse(value);
	if (!result.success) {
		throw new TRPCError({ code: "BAD_REQUEST", cause: result.error });
	}
	return result.data;
};

export const assignableRoleSchema = z.literal(["viewer", "editor"]);

export const roleSchema = assignableRoleSchema.or(z.literal("owner"));

export const currencyCodeSchema = flavored<CurrencyCode>(
	z.string().toUpperCase(),
).refine(isCurrencyCode, {
	params: { i18nKey: "validation.currencyDoesNotExist" },
});

export const receiptIdSchema = flavored<ReceiptId>(z.uuid());
export const receiptItemIdSchema = flavored<ReceiptItemId>(z.uuid());
export const sessionIdSchema = flavored<SessionId>(z.uuid());
export const botIdentitySchema = z.strictObject({
	botType: z.literal("telegram"),
	botIdentification: flavored<BotIdentification>(z.string().min(1)),
});
export const debtIdSchema = flavored<DebtId>(z.uuid());
export const emailSchema = z.codec(
	z.string().refine((value) => z.email().safeParse(value).success, {
		params: { i18nKey: "validation.invalidEmail" },
	}),
	z.object({ lowercase: z.email(), original: z.email() }),
	{
		decode: (email) => ({ lowercase: email.toLowerCase(), original: email }),
		/* c8 ignore next */
		encode: ({ original }) => original,
	},
);

export const UUID_REGEX =
	/^[0-9A-F]{8}-[0-9A-F]{4}-[4][0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}$/i;

export const MAX_INTENTIONS_AMOUNT = 3;

export { userIdSchema, peerIdSchema } from "~app/utils/validation";
