import { sql } from "kysely";

import type { Database } from "~db/database";
import {
	FUNCTIONS,
	RECEIPT_ITEM_CONSUMERS,
	RECEIPT_ITEM_PAYERS,
	RECEIPT_PARTICIPANTS,
} from "~db/migration/consts";

const shares = [RECEIPT_ITEM_PAYERS, RECEIPT_ITEM_CONSUMERS];
const checkParticipant = sql.id(FUNCTIONS.CHECK_SHARE_PARTICIPANT);
const deleteShares = sql.id(FUNCTIONS.DELETE_PARTICIPANT_SHARES);
const onDelete = sql.id(RECEIPT_PARTICIPANTS.TRIGGERS.DELETE_SHARES);

export const up = async (db: Database) => {
	// Shares reference an item, not a receipt. Lock its membership until the insert commits.
	await sql`
		CREATE FUNCTION ${checkParticipant}() RETURNS trigger LANGUAGE plpgsql AS $$
		BEGIN
			PERFORM 1 FROM "receiptParticipants" p
			JOIN "receiptItems" i ON i."receiptId" = p."receiptId"
			WHERE i.id = NEW."itemId" AND p."peerId" = NEW."peerId"
			FOR KEY SHARE OF p;
			IF NOT FOUND THEN
				RAISE EXCEPTION 'Share requires a receipt participant' USING ERRCODE = '23503';
			END IF;
			RETURN NEW;
		END $$;
	`.execute(db);
	for (const { TABLE_NAME, TRIGGERS } of shares) {
		await sql`
			CREATE TRIGGER ${sql.id(TRIGGERS.CHECK_PARTICIPANT)}
			BEFORE INSERT OR UPDATE OF "itemId", "peerId" ON ${sql.table(TABLE_NAME)}
			FOR EACH ROW EXECUTE FUNCTION ${checkParticipant}();
		`.execute(db);
	}
	await sql`
		CREATE FUNCTION ${deleteShares}() RETURNS trigger LANGUAGE plpgsql AS $$
		BEGIN
			DELETE FROM "receiptItemPayers" s USING "receiptItems" i
			WHERE s."itemId" = i.id AND i."receiptId" = OLD."receiptId" AND s."peerId" = OLD."peerId";
			DELETE FROM "receiptItemConsumers" s USING "receiptItems" i
			WHERE s."itemId" = i.id AND i."receiptId" = OLD."receiptId" AND s."peerId" = OLD."peerId";
			RETURN OLD;
		END $$;
		CREATE TRIGGER ${onDelete} AFTER DELETE ON "receiptParticipants"
		FOR EACH ROW EXECUTE FUNCTION ${deleteShares}();
	`.execute(db);
};

export const down = async (db: Database) => {
	for (const { TABLE_NAME, TRIGGERS } of shares) {
		await sql`DROP TRIGGER ${sql.id(TRIGGERS.CHECK_PARTICIPANT)} ON ${sql.table(TABLE_NAME)}`.execute(
			db,
		);
	}
	await sql`
		DROP TRIGGER ${onDelete} ON "receiptParticipants";
		DROP FUNCTION ${deleteShares}();
		DROP FUNCTION ${checkParticipant}();
	`.execute(db);
};
