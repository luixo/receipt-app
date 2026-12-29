import { sql } from "kysely";

import { isTestEnv } from "~db/migration/utils";

export const USERS = {
	INDEXES: {
		EMAIL: "users:email:index",
	},
	TRIGGERS: {
		UPDATE_TIMESTAMP: "users:updateTimestamp",
	},
} as const;

// Historical migrations still reference these names; new code uses USERS.
export const ACCOUNTS = {
	INDEXES: {
		EMAIL: "accounts:email:index",
	},
	TRIGGERS: {
		UPDATE_TIMESTAMP: "accounts:updateTimestamp",
	},
} as const;

export const SESSIONS = {
	INDEXES: {
		SESSION_ID: "sessions:sessionId:index",
		USER_ID: "sessions:userId:index",
		ACCOUNT_ID: "sessions:accountId:index",
	},
} as const;

export const USER_INREFENCE_USAGE = {
	TABLE_NAME: "userInferenceUsage",
} as const;

export const BOT_LINKS = {
	TABLE_NAME: "botLinks",
	INDEXES: {
		USER_ID: "botLinks:userId:index",
	},
	CONSTRAINTS: {
		IDENTITY: "botLinks:botType-botIdentification:primaryKey",
	},
} as const;

export const PEERS = {
	INDEXES: {
		OWNER_USER_ID: "peers:ownerUserId:index",
		OWNER_ACCOUNT_ID: "peers:ownerAccountId:index",
	},
	TRIGGERS: {
		UPDATE_TIMESTAMP: "peers:updateTimestamp",
	},
} as const;

export const RECEIPTS = {
	INDEXES: {
		OWNER_USER_ID: "receipts:ownerUserId:index",
		OWNER_ACCOUNT_ID: "receipts:ownerAccountId:index",
	},
	TRIGGERS: {
		UPDATE_TIMESTAMP: "receipts:updateTimestamp",
	},
} as const;

export const RECEIPT_ITEMS = {
	TABLE_NAME: "receiptItems",
	INDEXES: {
		RECEIPT_ID: "receiptItems:receiptId:index",
	},
	TRIGGERS: {
		UPDATE_TIMESTAMP: "receiptItems:updateTimestamp",
	},
} as const;

export const ITEM_PARTICIPANTS_DEPRECATED = {
	INDEXES: {
		ITEM_ID: "itemParticipants:itemId:index",
	},
	CONSTRAINTS: {
		ITEM_ID_USER_ID_PAIR: "itemParticipants:itemId-peerId:primaryKey",
	},
	TRIGGERS: {
		UPDATE_TIMESTAMP: "itemParticipants:updateTimestamp",
	},
} as const;

export const RECEIPT_ITEM_CONSUMERS = {
	TABLE_NAME: "receiptItemConsumers",
	INDEXES: {
		ITEM_ID: "receiptItemConsumers:itemId:index",
	},
	CONSTRAINTS: {
		ITEM_ID_USER_ID_PAIR: "receiptItemConsumers:itemId-peerId:primaryKey",
	},
	TRIGGERS: {
		UPDATE_TIMESTAMP: "receiptItemConsumers:updateTimestamp",
		CHECK_PARTICIPANT: "receiptItemConsumers:checkParticipant",
	},
} as const;

export const RECEIPT_ITEM_PAYERS = {
	TABLE_NAME: "receiptItemPayers",
	INDEXES: {
		ITEM_ID: "receiptItemPayers:itemId:index",
	},
	CONSTRAINTS: {
		ITEM_ID_USER_ID_PAIR: "receiptItemPayers:itemId-peerId:primaryKey",
	},
	TRIGGERS: {
		UPDATE_TIMESTAMP: "receiptItemPayers:updateTimestamp",
		CHECK_PARTICIPANT: "receiptItemPayers:checkParticipant",
	},
} as const;

export const RECEIPT_PARTICIPANTS = {
	INDEXES: {
		RECEIPT_ID: "receiptParticipants:receiptId:index",
		USER_ID: "receiptParticipants:peerId:index",
	},
	TRIGGERS: {
		UPDATE_TIMESTAMP: "receiptParticipants:updateTimestamp",
		DELETE_SHARES: "receiptParticipants:deleteShares",
	},
} as const;

export const ACCOUNT_CONNECTIONS_INTENTIONS = {
	INDEXES: {
		USER_ID: "userConnectionsIntentions:userId:index",
		TARGET_USER_ID: "userConnectionsIntentions:targetUserId:index",
		ACCOUNT_ID: "accountConnectionsIntentions:accountId:index",
		TARGET_ACCOUNT_ID: "accountConnectionsIntentions:targetAccountId:index",
	},
	CONSTRAINTS: {
		ACCOUNT_PAIR: "accountConnectionsIntentions:users:accountPair",
		USER_PAIR: "accountConnectionsIntentions:accountPeer:peerPair",
	},
	TRIGGERS: {
		UPDATE_TIMESTAMP: "accountConnectionsIntentions:updateTimestamp",
	},
} as const;

export const USER_SETTINGS = {
	TRIGGERS: {
		UPDATE_TIMESTAMP: "userSettings:updateTimestamp",
	},
} as const;

export const ACCOUNT_SETTINGS = {
	TRIGGERS: {
		UPDATE_TIMESTAMP: "accountSettings:updateTimestamp",
	},
} as const;

export const RESET_PASSWORD_INTENTIONS = {
	INDEXES: {
		USER_ID: "resetPasswordIntentions:userId:index",
		ACCOUNT_ID: "resetPasswordIntentions:accountId:index",
	},
	TRIGGERS: {
		UPDATE_TIMESTAMP: "resetPasswordIntentions:updateTimestamp",
	},
} as const;

export const DEBTS = {
	TABLE_NAME: "debts",
	INDEXES: {
		OWNER_USER_ID: "debts:ownerUserId:index",
		OWNER_ACCOUNT_ID: "debts:ownerAccountId:index",
		USER_ID: "debts:peerId:index",
	},
	CONSTRAINTS: {
		OWNER_ID_DEBT_ID_PAIR: "debts:ownerUserId:debtId:pair",
		OWNER_ID_RECEIPT_ID_USER_ID_TUPLE:
			"debtsSyncIntentions:ownerUserId:receiptId:peerId:tuple",
	},
	TRIGGERS: {
		UPDATE_TIMESTAMP: "debts:updateTimestamp",
	},
} as const;

export const DEBTS_SYNC_INTENTIONS = {
	INDEXES: {
		OWNER_USER_ID: "debtsSyncIntentions:ownerUserId:index",
		OWNER_ACCOUNT_ID: "debtsSyncIntentions:ownerAccountId:index",
		DEBT_ID: "debtsSyncIntentions:debtId:index",
	},
	TRIGGERS: {
		UPDATE_TIMESTAMP: "debtsSyncIntentions:updateTimestamp",
	},
} as const;

export const FUNCTIONS = {
	CHECK_SHARE_PARTICIPANT: "checkShareParticipant",
	DELETE_PARTICIPANT_SHARES: "deleteParticipantShares",
	UPDATE_TIMESTAMP_COLUMN: "updateTimestampColumn",
} as const;

export const CURRENT_TIMESTAMP = isTestEnv()
	? sql`TO_TIMESTAMP('2020/01/01', 'YYYY/MM/DD')`
	: sql`CURRENT_TIMESTAMP`;
