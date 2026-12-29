import { sql } from "kysely";

import type { Database } from "~db/database";
import {
	RECEIPT_ITEM_CONSUMERS,
	RECEIPT_ITEM_PAYERS,
} from "~db/migration/consts";

const tables = [RECEIPT_ITEM_CONSUMERS, RECEIPT_ITEM_PAYERS];

export const up = async (db: Database) => {
	for (const { TABLE_NAME, CONSTRAINTS } of tables) {
		// Enforce new writes without scanning or changing historical shares.
		await sql`ALTER TABLE ${sql.table(TABLE_NAME)}
			ADD CONSTRAINT ${sql.id(CONSTRAINTS.POSITIVE_PART)}
			CHECK (part > 0 AND part <> 'NaN'::numeric) NOT VALID`.execute(db);
	}
};

export const down = async (db: Database) => {
	for (const { TABLE_NAME, CONSTRAINTS } of tables) {
		await db.schema
			.alterTable(TABLE_NAME)
			.dropConstraint(CONSTRAINTS.POSITIVE_PART)
			.execute();
	}
};
