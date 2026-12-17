import { describe, expect } from "vitest";

import { createContext } from "~tests/backend/utils/context";
import {
	insertSession,
	insertUser,
	insertUserWithSession,
} from "~tests/backend/utils/data";
import {
	expectDatabaseDiffSnapshot,
	expectTRPCError,
} from "~tests/backend/utils/expect";
import { test } from "~tests/backend/utils/test";
import { freezeTemporal } from "~tests/utils/temporal-freeze";
import { getSessionCheck } from "~web/handlers/session/utils.test";
import { t } from "~web/handlers/trpc";

import { procedure } from "./cleanup";

const createCaller = t.createCallerFactory(t.router({ procedure }));

describe("sessions.cleanup", () => {
	describe("functionality", () => {
		test("sessions are removed", async ({ ctx }) => {
			// Verifying other sessions are not affected
			await insertUserWithSession(ctx);
			const now = Temporal.Now.zonedDateTimeISO();
			const { id: userId } = await insertUser(ctx);
			await insertSession(ctx, userId, {
				// non-expired session
				expirationTimestamp: now.add({ minutes: 1 }),
			});
			const expired = await insertSession(ctx, userId, {
				// just expired session
				expirationTimestamp: now.subtract({ minutes: 1 }),
			});
			await insertSession(ctx, userId, {
				// long expired session
				expirationTimestamp: now.subtract({ years: 1 }),
			});
			const checkSession = getSessionCheck(ctx, expired.id);
			freezeTemporal(now.subtract({ months: 2 }).toPlainDateTime());
			await checkSession();
			freezeTemporal(now.toPlainDateTime());
			const caller = createCaller(createContext(ctx));
			const result = await expectDatabaseDiffSnapshot(ctx, () =>
				caller.procedure(),
			);
			expect(result).toStrictEqual({ count: 2 });
			await expectTRPCError(
				checkSession,
				"UNAUTHORIZED",
				"Session id mismatch",
			);
		});
	});
});
