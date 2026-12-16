import { sql } from "kysely";
import { assert, describe, expect } from "vitest";

import { assertDatabase } from "~tests/backend/utils/data";
import { test } from "~tests/backend/utils/test";

describe("database", () => {
	test("SQL error logger works", async ({ ctx }) => {
		const database = assertDatabase(ctx);
		await expect(() =>
			sql`SELECT foo, ${"synthetic-secret"}`.execute(database),
		).rejects.toThrow(`column "foo" does not exist`);
		const loggedMessages = ctx.logger.getMessages();
		expect(loggedMessages).toHaveLength(1);
		assert(loggedMessages[0]);
		expect(loggedMessages[0]).toHaveLength(2);
		expect(loggedMessages[0][0]).toBe("Database query failed");
		type MessageType = { duration: number; sql: string };
		const typedMessage = loggedMessages[0][1] as MessageType;
		expect(typedMessage.duration).toBeTypeOf("number");
		expect(typedMessage).toStrictEqual<typeof typedMessage>({
			duration: typedMessage.duration,
			sql: "SELECT foo, $1",
		});
	});
});
