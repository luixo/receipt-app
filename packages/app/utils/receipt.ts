import {
	debtAmountSchemaDecimal,
	priceSchemaDecimal,
	quantitySchemaDecimal,
} from "~app/utils/validation";

export const getReceiptDebtName = (receiptName: string) =>
	`Receipt "${receiptName}"`;

type Line = { price: number; quantity: number };
const subunitsPerUnit = 10 ** debtAmountSchemaDecimal;
const scale = 10n ** BigInt(priceSchemaDecimal + quantitySchemaDecimal);

// Round each line once, keeping half-cents exact (e.g. 2.01 × 0.5).
export const getReceiptItemSubunits = (
	{ price, quantity }: Line,
	subunits = subunitsPerUnit,
) => {
	const priceUnits = BigInt(price.toFixed(priceSchemaDecimal).replace(".", ""));
	const quantityUnits = BigInt(
		Math.round(quantity * 10 ** quantitySchemaDecimal),
	);
	return (priceUnits * quantityUnits * BigInt(subunits) + scale / 2n) / scale;
};

export const getReceiptItemTotal = (item: Line) =>
	Number(getReceiptItemSubunits(item)) / subunitsPerUnit;

export const getReceiptTotal = (items: Line[]) =>
	Number(items.reduce((sum, item) => sum + getReceiptItemSubunits(item), 0n)) /
	subunitsPerUnit;
