import {
	debtAmountSchemaDecimal,
	priceSchemaDecimal,
	quantitySchemaDecimal,
} from "~app/utils/validation";
import { bigIntToNumber, numberToBigInt, roundedRatio } from "~utils/bigint";

type Line = { price: number; quantity: number };
const subunitsPerUnit = 10 ** debtAmountSchemaDecimal;
const scale = 10n ** BigInt(priceSchemaDecimal + quantitySchemaDecimal);

// Round each line once, keeping half-cents exact (e.g. 2.01 × 0.5).
export const getReceiptItemSubunits = (
	{ price, quantity }: Line,
	subunits = subunitsPerUnit,
) => {
	const priceUnits = numberToBigInt(price, priceSchemaDecimal);
	const quantityUnits = numberToBigInt(quantity, quantitySchemaDecimal);
	return roundedRatio(priceUnits * quantityUnits * BigInt(subunits), scale);
};

export const getReceiptItemTotal = (item: Line) =>
	bigIntToNumber(getReceiptItemSubunits(item), debtAmountSchemaDecimal);

export const getReceiptTotal = (items: Line[]) =>
	bigIntToNumber(
		items.reduce((sum, item) => sum + getReceiptItemSubunits(item), 0n),
		debtAmountSchemaDecimal,
	);
