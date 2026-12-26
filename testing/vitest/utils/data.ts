import { faker } from "@faker-js/faker";
import { assert } from "vitest";

import type { CurrencyCode } from "~app/utils/currency";
import type {
	DebtId,
	PeerId,
	ReceiptId,
	ReceiptItemId,
	SessionId,
	UserId,
} from "~db/ids";
import type { BotLink, ReceiptRole } from "~db/types.gen";
import type { TestContext } from "~tests/backend/utils/test";
import { asFixedSizeArray } from "~utils/array";
import { toMajor, toMinor } from "~web/handlers/money";

export const assertDatabase = (ctx: TestContext) => {
	assert(ctx.database, "This test required DB to exist");
	return ctx.database.instance;
};

export type UserSettingsData = {
	manualAcceptDebts: boolean;
};

export const insertUserSettings = async (
	ctx: TestContext,
	userId: UserId,
	data: UserSettingsData,
) => {
	const database = assertDatabase(ctx);
	await database
		.insertInto("userSettings")
		.values({
			userId,
			manualAcceptDebts: data.manualAcceptDebts,
		})
		.executeTakeFirstOrThrow();
};

type PeerData = {
	connectedUserId?: UserId;
	id?: PeerId;
	name?: string;
	publicName?: string;
};

export const insertPeer = async (
	ctx: TestContext,
	ownerUserId: UserId,
	data: PeerData = {},
) => {
	const database = assertDatabase(ctx);
	const { id, name } = await database
		.insertInto("peers")
		.values({
			id: data.id || ctx.getTestUuid(),
			ownerUserId,
			name: data.name || faker.person.firstName(),
			publicName: data.publicName,
			connectedUserId: data.connectedUserId,
		})
		.returning(["id", "name"])
		.executeTakeFirstOrThrow();
	return { id, name, publicName: data.publicName };
};

type UserData = {
	id?: UserId;
	email?: string;
	avatarTimestamp?: Temporal.ZonedDateTime | null;
	password?: string;
	resetRequired?: boolean;
	confirmation?: {
		token?: string;
		timestamp?: Temporal.ZonedDateTime;
	};
	settings?: UserSettingsData;
	peer?: Pick<PeerData, "name">;
	role?: string;
};

export const insertUser = async (ctx: TestContext, data: UserData = {}) => {
	const database = assertDatabase(ctx);
	const password = data.password || faker.internet.password();
	// Use cheaper Argon2id settings only for seeded test users.
	const passwordHash = data.resetRequired
		? null
		: await globalThis.Bun.password.hash(password, {
				algorithm: "argon2id",
				memoryCost: 512,
				timeCost: 1,
			});
	const {
		id,
		email,
		confirmationToken,
		confirmationTokenTimestamp,
		avatarTimestamp,
	} = await database
		.insertInto("users")
		.values({
			id: data.id || ctx.getTestUserId(),
			email: (data.email || faker.internet.email()).toLowerCase(),
			passwordHash,
			confirmationToken: data.confirmation
				? data.confirmation.token || ctx.getTestUuid()
				: undefined,
			confirmationTokenTimestamp: data.confirmation
				? data.confirmation.timestamp || Temporal.Now.zonedDateTimeISO()
				: undefined,
			avatarTimestamp:
				data.avatarTimestamp === null
					? null
					: (data.avatarTimestamp ??
						Temporal.ZonedDateTime.from(
							`${faker.date.past().toISOString()}[UTC]`,
						)),
			role: data.role,
		})
		.returning([
			"id",
			"email",
			"confirmationToken",
			"confirmationTokenTimestamp",
			"avatarTimestamp",
		])
		.executeTakeFirstOrThrow();
	if (data.settings) {
		await insertUserSettings(ctx, id, data.settings);
	}
	const { id: peerId, name } = await database
		.insertInto("peers")
		.values({
			id: id as PeerId,
			ownerUserId: id,
			name: data.peer?.name || faker.person.firstName(),
			connectedUserId: id,
		})
		.returning(["id", "name"])
		.executeTakeFirstOrThrow();
	return {
		id,
		email,
		password,
		passwordHash,
		confirmationToken,
		confirmationTokenTimestamp,
		peerId,
		name,
		avatarTimestamp,
	};
};

type ConnectedPeerData = { userId: UserId } & Omit<PeerData, "connectedUserId">;

export const insertConnectedPeers = async (
	ctx: TestContext,
	usersOrData: [UserId | ConnectedPeerData, UserId | ConnectedPeerData],
) => {
	const database = assertDatabase(ctx);
	const asTwoElementsTuple = asFixedSizeArray<2>();
	const dataWithIds = asTwoElementsTuple(
		usersOrData.map((userOrDatum, index) => {
			const connectedData = usersOrData[index === 0 ? 1 : 0];
			const sureData: Omit<ConnectedPeerData, "userId"> =
				typeof userOrDatum === "string" ? {} : userOrDatum;
			return {
				userId:
					typeof userOrDatum === "string" ? userOrDatum : userOrDatum.userId,
				connectedUserId:
					typeof connectedData === "string"
						? connectedData
						: connectedData.userId,
				data: sureData,
			};
		}),
	);
	const [firstResult, secondResult] = asTwoElementsTuple(
		await Promise.all(
			dataWithIds.map(({ userId, connectedUserId, data }) =>
				database
					.insertInto("peers")
					.values({
						id: data.id || ctx.getTestUuid(),
						ownerUserId: userId,
						name: data.name || faker.person.firstName(),
						publicName: data.publicName,
						connectedUserId,
					})
					.returning(["id", "name"])
					.executeTakeFirstOrThrow(),
			),
		),
	);
	const [firstDatum, secondDatum] = dataWithIds;
	return asTwoElementsTuple([
		{
			id: firstResult.id,
			name: firstResult.name,
			publicName: firstDatum.data.publicName,
			connectedUserId: firstDatum.connectedUserId,
		},
		{
			id: secondResult.id,
			name: secondResult.name,
			publicName: secondDatum.data.publicName,
			connectedUserId: secondDatum.connectedUserId,
		},
	]);
};

type InferenceUsage = {
	userId: UserId;
	spent: number;
	limit?: number | null;
	lastResetAt?: Temporal.ZonedDateTime;
};

export const insertInferenceUsage = async (
	ctx: TestContext,
	data: InferenceUsage,
) => {
	const database = assertDatabase(ctx);
	const result = await database
		.insertInto("userInferenceUsage")
		.values(data)
		.returningAll()
		.executeTakeFirstOrThrow();
	return {
		spent: result.spent,
		lastResetAt: result.lastResetAt,
		limit: result.limit,
	};
};

export const insertBotLink = (ctx: TestContext, link: BotLink) =>
	assertDatabase(ctx).insertInto("botLinks").values(link).execute();

type SessionData = {
	id?: SessionId;
	expirationTimestamp?: Temporal.ZonedDateTime;
};

export const insertSession = async (
	ctx: TestContext,
	userId: UserId,
	data: SessionData = {},
) => {
	const database = assertDatabase(ctx);
	const { sessionId, expirationTimestamp } = await database
		.insertInto("sessions")
		.values({
			sessionId: data.id || ctx.getTestUuid(),
			userId,
			expirationTimestamp:
				data.expirationTimestamp ||
				Temporal.Now.zonedDateTimeISO().add({ years: 1 }),
		})
		.returning(["sessionId", "expirationTimestamp"])
		.executeTakeFirstOrThrow();
	return { id: sessionId, expirationTimestamp };
};

type ResetPasswordIntentionData = {
	id?: SessionId;
	expiresTimestamp?: Temporal.ZonedDateTime;
	token?: string;
};

export const insertResetPasswordIntention = async (
	ctx: TestContext,
	userId: UserId,
	data: ResetPasswordIntentionData = {},
) => {
	const database = assertDatabase(ctx);
	const { token, expiresTimestamp } = await database
		.insertInto("resetPasswordIntentions")
		.values({
			userId,
			expiresTimestamp:
				data.expiresTimestamp ||
				Temporal.Now.zonedDateTimeISO().add({ years: 1 }),
			token: data.token || ctx.getTestUuid(),
		})
		.returning(["expiresTimestamp", "token"])
		.executeTakeFirstOrThrow();
	return { token, expiresTimestamp };
};

type DebtData = {
	id?: DebtId;
	currencyCode?: CurrencyCode;
	amount?: number;
	amountMinor?: bigint;
	timestamp?: Temporal.PlainDate;
	createdAt?: Temporal.ZonedDateTime;
	note?: string;
	receiptId?: ReceiptId;
};

export const insertDebt = async (
	ctx: TestContext,
	ownerUserId: UserId,
	peerId: PeerId,
	data: DebtData = {},
) => {
	const database = assertDatabase(ctx);
	const {
		id,
		currencyCode,
		amount,
		timestamp,
		createdAt,
		note,
		updatedAt,
		receiptId,
	} = await database
		.insertInto("debts")
		.values({
			id: data.id || ctx.getTestUuid(),
			ownerUserId,
			peerId,
			currencyCode: data.currencyCode || faker.finance.currencyCode(),
			amountMinor:
				data.amountMinor ??
				toMinor(
					data.amount ??
						(faker.datatype.boolean() ? 1 : -1) *
							Number(faker.finance.amount()),
				),
			timestamp: data.timestamp ?? Temporal.Now.plainDateISO(),
			createdAt: data.createdAt ?? Temporal.Now.zonedDateTimeISO(),
			note: data.note ?? faker.lorem.sentence(),
			receiptId: data.receiptId ?? null,
		})
		.returning([
			"id",
			"currencyCode",
			"amountMinor as amount",
			"timestamp",
			"createdAt",
			"note",
			"updatedAt",
			"receiptId",
		])
		.executeTakeFirstOrThrow();
	return {
		id,
		currencyCode,
		amount: toMajor(amount),
		timestamp,
		createdAt,
		note,
		updatedAt,
		receiptId,
	};
};

export type InsertedDebt = Awaited<ReturnType<typeof insertDebt>>;

const updateDebt = async (
	ctx: TestContext,
	ownerUserId: UserId,
	debtId: DebtId,
) => {
	const database = assertDatabase(ctx);
	const debt = await database
		.selectFrom("debts")
		.where((eb) =>
			eb.and([
				eb("debts.ownerUserId", "=", ownerUserId),
				eb("debts.id", "=", debtId),
			]),
		)
		.select("debts.note")
		.limit(1)
		.executeTakeFirst();
	if (!debt) {
		throw new Error(
			`Expected to update debt id "${debtId}" of  user id "${ownerUserId}", but find none.`,
		);
	}
	const { updatedAt } = await database
		.updateTable("debts")
		.where((eb) =>
			eb.and([
				eb("debts.ownerUserId", "=", ownerUserId),
				eb("debts.id", "=", debtId),
			]),
		)
		.set({ note: debt.note })
		.returning("debts.updatedAt")
		.executeTakeFirstOrThrow();
	return { updatedAt };
};

type ReturnDebtData = Awaited<ReturnType<typeof insertDebt>>;

export const insertSyncedDebts = async (
	ctx: TestContext,
	[ownerUserId, peerId, data = {}]: [UserId, PeerId, DebtData?],
	[foreignOwnerUserId, foreignPeerId]: [UserId, PeerId],
	desync?: {
		fn?: (input: ReturnDebtData) => ReturnDebtData;
		ahead?: "our" | "their";
	},
) => {
	const originalDebt = await insertDebt(ctx, ownerUserId, peerId, data);
	const reverseDebtObject = desync?.fn ? desync.fn(originalDebt) : originalDebt;
	const reverseDebt = await insertDebt(ctx, foreignOwnerUserId, foreignPeerId, {
		id: reverseDebtObject.id,
		currencyCode: reverseDebtObject.currencyCode,
		amount: -reverseDebtObject.amount,
		timestamp: reverseDebtObject.timestamp,
		createdAt: reverseDebtObject.createdAt,
		note: reverseDebtObject.note,
		receiptId: reverseDebtObject.receiptId || undefined,
	});
	switch (desync?.ahead) {
		case "our": {
			const { updatedAt: selfUpdatedAt } = await updateDebt(
				ctx,
				ownerUserId,
				reverseDebt.id,
			);
			originalDebt.updatedAt = selfUpdatedAt;
			break;
		}
		case "their": {
			const { updatedAt: reverseUpdatedAt } = await updateDebt(
				ctx,
				foreignOwnerUserId,
				reverseDebt.id,
			);
			reverseDebt.updatedAt = reverseUpdatedAt;
			break;
		}
		default:
			break;
	}
	return [originalDebt, reverseDebt] as const;
};

type ReceiptData = {
	id?: ReceiptId;
	currencyCode?: CurrencyCode;
	name?: string;
	createdAt?: Temporal.ZonedDateTime;
	issued?: Temporal.PlainDate;
};

export const insertReceipt = async (
	ctx: TestContext,
	ownerUserId: UserId,
	data: ReceiptData = {},
) => {
	const database = assertDatabase(ctx);
	const { id, currencyCode, name, createdAt, issued } = await database
		.insertInto("receipts")
		.values({
			id: data.id || ctx.getTestUuid(),
			ownerUserId,
			name: data.name ?? faker.lorem.words(2),
			currencyCode: data.currencyCode || faker.finance.currencyCode(),
			createdAt: data.createdAt ?? Temporal.Now.zonedDateTimeISO(),
			issued: data.issued ?? Temporal.Now.plainDateISO(),
		})
		.returning(["id", "currencyCode", "name", "createdAt", "issued"])
		.executeTakeFirstOrThrow();
	await database
		.insertInto("receiptItems")
		.values({
			name: "",
			priceMinor: 0n,
			quantity: "0",
			id: id as ReceiptItemId,
			receiptId: id,
		})
		.execute();
	return {
		id,
		currencyCode,
		name,
		createdAt,
		issued,
		ownerUserId,
	};
};

type ReceiptParticipantData = {
	role?: Exclude<ReceiptRole, "owner">;
	createdAt?: Temporal.ZonedDateTime;
};

export const insertReceiptParticipant = async (
	ctx: TestContext,
	receiptId: ReceiptId,
	peerId: PeerId,
	data: ReceiptParticipantData = {},
) => {
	const database = assertDatabase(ctx);
	const { ownerUserId } = await database
		.selectFrom("receipts")
		.select("ownerUserId")
		.where("receipts.id", "=", receiptId)
		.executeTakeFirstOrThrow(
			() => new Error(`Expected to have receipt id ${receiptId} in tests`),
		);
	const { createdAt, role } = await database
		.insertInto("receiptParticipants")
		.values({
			receiptId,
			peerId,
			role: peerId === ownerUserId ? "owner" : (data.role ?? "viewer"),
			createdAt: data.createdAt ?? Temporal.Now.zonedDateTimeISO(),
		})
		.returning(["createdAt", "role"])
		.executeTakeFirstOrThrow();
	return { createdAt, peerId, role };
};

type ReceiptPayerData = {
	part?: number;
	createdAt?: Temporal.ZonedDateTime;
};

export const insertReceiptPayer = async (
	ctx: TestContext,
	receiptId: ReceiptId,
	peerId: PeerId,
	data: ReceiptPayerData = {},
) => {
	const database = assertDatabase(ctx);
	const { createdAt, part } = await database
		.insertInto("receiptItemConsumers")
		.values({
			itemId: receiptId as ReceiptItemId,
			peerId,
			part: (data.part ?? 1).toString(),
			createdAt: data.createdAt ?? Temporal.Now.zonedDateTimeISO(),
		})
		.returning(["createdAt", "part"])
		.executeTakeFirstOrThrow();
	return { createdAt, peerId, part };
};

type ReceiptItemData = {
	id?: ReceiptItemId;
	name?: string;
	price?: number;
	quantity?: number;
	createdAt?: Temporal.ZonedDateTime;
};

export const insertReceiptItem = async (
	ctx: TestContext,
	receiptId: ReceiptId,
	data: ReceiptItemData = {},
) => {
	const database = assertDatabase(ctx);
	await database
		.selectFrom("receipts")
		.where("receipts.id", "=", receiptId)
		.executeTakeFirstOrThrow(
			() => new Error(`Expected to have receipt id ${receiptId} in tests`),
		);
	const { id, name, price, quantity, createdAt } = await database
		.insertInto("receiptItems")
		.values({
			receiptId,
			id: data.id || ctx.getTestUuid(),
			name:
				data.name ??
				`${faker.commerce.productAdjective()} ${faker.commerce.product()}`,
			priceMinor: toMinor(
				data.price ??
					faker.number.float({ min: 1, max: 10_000, multipleOf: 0.01 }),
			),
			quantity: (
				data.quantity ?? faker.number.int({ min: 1, max: 5 })
			).toString(),
			createdAt: data.createdAt ?? Temporal.Now.zonedDateTimeISO(),
		})
		.returning(["id", "name", "priceMinor as price", "quantity", "createdAt"])
		.executeTakeFirstOrThrow();
	return { id, name, price: toMajor(price), quantity, createdAt };
};

type ReceiptItemConsumerData = {
	part?: number;
	createdAt?: Temporal.ZonedDateTime;
};

export const insertReceiptItemConsumer = async (
	ctx: TestContext,
	itemId: ReceiptItemId,
	peerId: PeerId,
	data: ReceiptItemConsumerData = {},
) => {
	const database = assertDatabase(ctx);
	await database
		.selectFrom("receiptItems")
		.where("receiptItems.id", "=", itemId)
		.executeTakeFirstOrThrow(
			() => new Error(`Expected to have receipt item id ${itemId} in tests`),
		);
	const { part, createdAt } = await database
		.insertInto("receiptItemConsumers")
		.values({
			peerId,
			itemId,
			part: (data.part ?? 1).toString(),
			createdAt: data.createdAt ?? Temporal.Now.zonedDateTimeISO(),
		})
		.returning(["part", "createdAt"])
		.executeTakeFirstOrThrow();
	return { part, createdAt, peerId, itemId };
};

type ReceiptItemPayerData = {
	part?: number;
	createdAt?: Temporal.ZonedDateTime;
};

export const insertReceiptItemPayer = async (
	ctx: TestContext,
	itemId: ReceiptItemId,
	peerId: PeerId,
	data: ReceiptItemPayerData = {},
) => {
	const database = assertDatabase(ctx);
	await database
		.selectFrom("receiptItems")
		.where("receiptItems.id", "=", itemId)
		.executeTakeFirstOrThrow(
			() => new Error(`Expected to have receipt item id ${itemId} in tests`),
		);
	const { part, createdAt } = await database
		.insertInto("receiptItemPayers")
		.values({
			peerId,
			itemId,
			part: (data.part ?? 1).toString(),
			createdAt: data.createdAt ?? Temporal.Now.zonedDateTimeISO(),
		})
		.returning(["part", "createdAt"])
		.executeTakeFirstOrThrow();
	return { part, createdAt, peerId, itemId };
};

type UserWithSessionData = {
	user?: UserData;
	session?: SessionData;
	peer?: Pick<PeerData, "name">;
};

export const insertUserWithSession = async (
	ctx: TestContext,
	data: UserWithSessionData = {},
) => {
	const {
		id: userId,
		peerId,
		name,
		...user
	} = await insertUser(ctx, data.user);
	const { id: sessionId, ...session } = await insertSession(
		ctx,
		userId,
		data.session,
	);
	return { userId, user, sessionId, session, peerId, name };
};
