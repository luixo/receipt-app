import type { LogEvent, PostgresPool, PostgresPoolClient } from "kysely";
import { Kysely, PostgresDialect } from "kysely";
import type { Deserializer, Serializer } from "kysely-plugin-serialize";
import {
	SerializePlugin,
	defaultDeserializer,
	defaultSerializer,
} from "kysely-plugin-serialize";
import { entries, isPlainObject, mapValues } from "remeda";

import type { DB } from "~db/types.gen";
import type { TemporalMapping } from "~utils/temporal";
import type { Logger } from "~web/providers/server/logger";

export type Database = Kysely<DB>;

const getLogger = (logger: Logger) => (logEvent: LogEvent) => {
	const common = {
		sql: logEvent.query.sql,
		duration: logEvent.queryDurationMillis,
	};
	if (logEvent.level === "query") {
		logger.debug("Database query", common);
	} else {
		logger.error("Database query failed", common);
	}
};

const serializer: Serializer = (input) => {
	if (
		input instanceof Temporal.ZonedDateTime ||
		input instanceof Temporal.PlainDate ||
		input instanceof Temporal.PlainDateTime ||
		input instanceof Temporal.PlainTime
	) {
		return input
			.toString()
			.replace("T", " ")
			.replace(/\[.*\]$/, "");
	}
	return defaultSerializer(input);
};
const deserializeRegexes = {
	plainDate: /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/,
	plainTime: /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?$/,
	plainDateTime:
		/^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])[ T](?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?$/,
	zonedDateTime:
		/^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])[ T](?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|-0[1-9]|-1\d|-2[0-3]|-00:?(?:0[1-9]|[1-5]\d)|\+[01]\d|\+2[0-3])(?:|:?[0-5]\d)$/,
} satisfies Record<keyof TemporalMapping, RegExp>;
const temporalFrom = {
	plainTime: (input: string) => Temporal.PlainTime.from(input),
	plainDate: (input: string) => Temporal.PlainDate.from(input),
	plainDateTime: (input: string) => Temporal.PlainDateTime.from(input),
	zonedDateTime: (input: string) =>
		Temporal.Instant.from(input).toZonedDateTimeISO("UTC"),
} satisfies Record<keyof TemporalMapping, (input: string) => unknown>;
const deserializer: Deserializer = (input) => {
	if (input === null || typeof input === "boolean") {
		return input;
	}
	if (Array.isArray(input)) {
		return input.map((element) => deserializer(element));
	}
	if (typeof input === "string") {
		const regexTypeMatch = entries(deserializeRegexes).find(([, regex]) =>
			regex.test(input),
		);
		if (regexTypeMatch) {
			const [type] = regexTypeMatch;
			return temporalFrom[type](input);
		}
	}
	if (isPlainObject(input)) {
		return mapValues(input, (element) => deserializer(element));
	}
	return defaultDeserializer(input);
};

type DatabaseOptions = {
	logger?: Logger;
	connectionString: string;
	sharedKey?: string;
	max?: number;
	raw?: boolean;
};

// Bun returns Date for all three PostgreSQL date and timestamp types.
const PG_DATE = 1082;
const PG_TIMESTAMP = 1114;
const normalizeValue = (value: unknown, type: number) => {
	if (typeof value === "bigint") {
		return Number(value);
	}
	if (!(value instanceof Date)) {
		return value;
	}
	const iso = value.toISOString();
	if (type === PG_DATE) {
		return iso.slice(0, 10);
	}
	const offset = type === PG_TIMESTAMP ? "" : "+00";
	return iso.replace("T", " ").replace(/\.?0{0,3}Z$/, offset);
};

const sharedPools = new Map<string, PostgresPool>();
const createPool = ({
	connectionString,
	sharedKey,
	max = 10,
}: DatabaseOptions): PostgresPool => {
	const options = { max, idleTimeout: 10, bigint: true };
	const sql = new globalThis.Bun.SQL(connectionString, options);
	return {
		options,
		connect: async () => {
			const connection = await sql.reserve();
			const query = async (text: string, parameters: readonly unknown[]) => {
				const result = await connection.unsafe<Record<string, unknown>[]>(
					text,
					[...parameters],
				);
				// Multi-statement migrations return a list of results, with no shared row set.
				if (!result.columns) {
					return { rows: [] };
				}
				for (const { name, type } of result.columns) {
					for (const row of result) {
						row[name] = normalizeValue(row[name], type);
					}
				}
				return {
					command: result.command,
					rowCount: result.count,
					rows: [...result],
				};
			};
			return {
				// Kysely only calls the cursor overload when a cursor is configured.
				query: query as PostgresPoolClient["query"],
				release: (destroy) => {
					void (destroy ? connection.close() : connection.release());
				},
			};
		},
		end: () => {
			if (sharedKey) {
				sharedPools.delete(sharedKey);
			}
			return sql.close();
		},
	};
};
export const getDatabase = (options: DatabaseOptions) => {
	const { logger, sharedKey, raw } = options;
	let pool = sharedKey ? sharedPools.get(sharedKey) : undefined;
	if (!pool) {
		pool = createPool(options);
		if (sharedKey) {
			sharedPools.set(sharedKey, pool);
		}
	}
	return new Kysely<DB>({
		dialect: new PostgresDialect({ pool }),
		log: logger && getLogger(logger),
		plugins: raw ? [] : [new SerializePlugin({ serializer, deserializer })],
	});
};
