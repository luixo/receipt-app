export type UserId = string & { __flavor?: "users" };
export type BotIdentification = string & { __flavor?: "botLinks" };
export type DebtId = string & { __flavor?: "debts" };
export type DebtOperationId = string & { __flavor?: "debtOperations" };
export type ReceiptItemId = string & { __flavor?: "receiptItems" };
export type ReceiptId = string & { __flavor?: "receipts" };
export type SessionId = string & { __flavor?: "sessions" };
export type PeerId = string & { __flavor?: "peers" };
