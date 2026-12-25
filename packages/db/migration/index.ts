import type { Migration } from "kysely/migration";
import { Migrator } from "kysely/migration";
import path from "node:path";
import { isEmpty, mapKeys } from "remeda";

import { getDatabase } from "~db/database";

// Bundle the modules under the same names that kysely-ctl records in PostgreSQL.
const migrations = mapKeys(
	import.meta.glob<Migration>("./migrations/*.ts", { eager: true }),
	(file) => path.basename(file, ".ts"),
);

export const migrate = async (connectionString: string) => {
	if (isEmpty(migrations)) {
		throw new Error("No database migrations found.");
	}
	await using db = getDatabase({ connectionString, raw: true, max: 1 });
	const migrator = new Migrator({
		db,
		provider: { getMigrations: () => Promise.resolve(migrations) },
	});
	const result = await migrator.migrateToLatest();
	if ("error" in result) {
		const failed = result.results?.find(({ status }) => status === "Error");
		if (failed) {
			throw new Error(`Migration "${failed.migrationName}" failed.`, {
				cause: result.error,
			});
		}
		throw result.error;
	}
	return result.results?.length ?? 0;
};

if (import.meta.main) {
	const databaseUrl = import.meta.env.DATABASE_URL;
	if (!databaseUrl) {
		throw new Error("DATABASE_URL is required to run migrations.");
	}
	const count = await migrate(databaseUrl);
	process.stdout.write(`Database migrations applied: ${count}\n`);
}
