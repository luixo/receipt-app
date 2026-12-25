import { sql } from "kysely";
import { assert, describe, expect } from "vitest";

import { migrate } from "~db/migration/index";
import { assertDatabase } from "~tests/backend/utils/data";
import { test } from "~tests/backend/utils/test";

import { getDatabase } from "./database";

describe("database", () => {
	test("skips previously applied migrations on restart", async ({ ctx }) => {
		assert(ctx.database);
		await expect(migrate(ctx.database.connectionString)).resolves.toBe(0);
	});

	test("shares a live pool and replaces it after shutdown", async ({ ctx }) => {
		assert(ctx.database);
		const options = {
			connectionString: ctx.database.connectionString,
			sharedKey: "shared-test",
			max: 1,
		};
		const getPid = async () => {
			const database = getDatabase(options);
			const { pid } = await database
				.selectNoFrom(sql<number>`pg_backend_pid()`.as("pid"))
				.executeTakeFirstOrThrow();
			return { database, pid };
		};
		const first = await getPid();
		try {
			await expect(getPid()).resolves.toMatchObject({ pid: first.pid });
		} finally {
			await first.database.destroy();
		}
		const next = await getPid();
		try {
			expect(next.pid).not.toBe(first.pid);
		} finally {
			await next.database.destroy();
		}
	});

	test("runs multi-statement migrations and returns raw timestamps to milliseconds", async ({
		ctx,
	}) => {
		assert(ctx.database);
		const database = getDatabase({
			connectionString: ctx.database.connectionString,
			raw: true,
			max: 1,
		});
		try {
			await sql`create temporary table migration_test (ts timestamp);
				insert into migration_test values ('2026-01-02 03:04:05.123456')`.execute(
				database,
			);
			const { rows } = await sql`select ts from migration_test`.execute(
				database,
			);
			expect(rows).toStrictEqual([{ ts: "2026-01-02 03:04:05.123" }]);
		} finally {
			await database.destroy();
		}
	});

	test("discards a disconnected transaction and accepts another query", async ({
		ctx,
	}) => {
		const database = assertDatabase(ctx);
		await expect(
			database
				.transaction()
				.execute((tx) =>
					sql`select pg_terminate_backend(pg_backend_pid())`.execute(tx),
				),
		).rejects.toThrow(/terminating connection|connection closed/i);
		const { rows } = await sql`select 1 as value`.execute(database);
		expect(rows).toStrictEqual([{ value: 1 }]);
	});

	test("returns Temporal values and PostgreSQL scalar types", async ({
		ctx,
	}) => {
		const database = assertDatabase(ctx);
		const timestamp = Temporal.ZonedDateTime.from(
			"2026-01-02T03:04:05.123Z[UTC]",
		);
		const row = await database
			.selectNoFrom([
				sql<Temporal.ZonedDateTime>`${timestamp}::timestamptz`.as("timestamp"),
				sql<Temporal.PlainDate>`${timestamp.toPlainDate()}::date`.as("date"),
				sql<Temporal.PlainDateTime>`${timestamp.toPlainDateTime()}::timestamp`.as(
					"local",
				),
				sql<Temporal.PlainTime>`${timestamp.toPlainTime()}::time`.as("time"),
				sql<boolean>`false`.as("flag"),
				sql<bigint>`9007199254740993::int8`.as("minor"),
				sql<string>`1.23450::numeric`.as("amount"),
				sql<null>`null::text`.as("missing"),
			])
			.executeTakeFirstOrThrow();
		expect(row.timestamp.equals(timestamp)).toBe(true);
		expect(row.date.equals(timestamp.toPlainDate())).toBe(true);
		expect(row.local.equals(timestamp.toPlainDateTime())).toBe(true);
		expect(row.time.equals(timestamp.toPlainTime())).toBe(true);
		expect(row).toMatchObject({
			flag: false,
			minor: 9_007_199_254_740_993n,
			amount: "1.23450",
			missing: null,
		});
	});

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
