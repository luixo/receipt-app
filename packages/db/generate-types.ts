import {
	AliasDeclarationNode,
	Cli,
	IdentifierNode,
	TypeScriptSerializer,
} from "kysely-codegen";
import { entries, fromEntries, mapValues } from "remeda";

import type { DB } from "~db/types.gen";

const typeMapping = {
	date: "Temporal.PlainDate",
	time: "Temporal.PlainTime",
	timetz: "Temporal.ZonedTime",
	timestamp: "Temporal.PlainDateTime",
	timestamptz: "Temporal.ZonedDateTime",
};

const TYPES: Record<
	string,
	{
		importSource: string;
		tables: Partial<{
			[K in keyof DB]: (keyof DB[K])[];
		}>;
	}
> = {
	CurrencyCode: {
		importSource: "~app/utils/currency",
		tables: {
			debts: ["currencyCode"],
			receipts: ["currencyCode"],
		},
	},
	UserId: {
		importSource: "~db/ids",
		tables: {
			botLinks: ["userId"],
			userInferenceUsage: ["userId"],
			userSettings: ["userId"],
			sessions: ["userId"],
			users: ["id"],
			debts: ["ownerUserId"],
			debtOperations: ["ownerUserId"],
			receipts: ["ownerUserId"],
			resetPasswordIntentions: ["userId"],
			peers: ["ownerUserId", "connectedUserId"],
		},
	},
	BotIdentification: {
		importSource: "~db/ids",
		tables: { botLinks: ["botIdentification"] },
	},
	DebtOperationId: {
		importSource: "~db/ids",
		tables: { debtOperations: ["id"] },
	},
	DebtId: {
		importSource: "~db/ids",
		tables: {
			debts: ["id"],
		},
	},
	ReceiptItemId: {
		importSource: "~db/ids",
		tables: {
			receiptItemConsumers: ["itemId"],
			receiptItems: ["id"],
			receiptItemPayers: ["itemId"],
		},
	},
	ReceiptId: {
		importSource: "~db/ids",
		tables: {
			debts: ["receiptId"],
			receiptItems: ["receiptId"],
			receiptParticipants: ["receiptId"],
			receipts: ["id"],
		},
	},
	SessionId: {
		importSource: "~db/ids",
		tables: {
			sessions: ["sessionId"],
		},
	},
	PeerId: {
		importSource: "~db/ids",
		tables: {
			debts: ["peerId"],
			receiptItemConsumers: ["peerId"],
			receiptParticipants: ["peerId"],
			peers: ["id"],
			receiptItemPayers: ["peerId"],
		},
	},
};

const mapping: Partial<Record<string, string>> = {
	Bottype: "BotType",
	Receiptrole: "ReceiptRole",
};
const remapName = (name: string) => mapping[name] ?? name;

class TypeSerializer extends TypeScriptSerializer {
	public override serializeAliasDeclaration(node: AliasDeclarationNode) {
		return super.serializeAliasDeclaration(
			new AliasDeclarationNode(remapName(node.id.name), node.body),
		);
	}

	public override serializeIdentifier(node: IdentifierNode) {
		return remapName(super.serializeIdentifier(node));
	}
}

const serializer = new TypeSerializer({ singularize: true });

await new Cli().run({
	argv: process.argv.slice(2),
	config: {
		camelCase: true,
		outFile: "src/types.gen.ts",
		serializer: { serializeFile: serializer.serializeFile.bind(serializer) },
		customImports: mapValues(TYPES, ({ importSource }) => importSource),
		overrides: {
			// String overrides use the legacy TypeScript compiler API and skip nullability.
			columns: fromEntries(
				entries(TYPES).flatMap(([typeName, { tables }]) =>
					entries(tables).flatMap(([tableName, columnNames]) =>
						columnNames.map(
							(columnName) =>
								[
									`${tableName}.${columnName}`,
									new IdentifierNode(typeName),
								] as const,
						),
					),
				),
			),
		},
		typeMapping,
	},
});
