import { TRPCError } from "@trpc/server";

// Temporary boundary for the decimal tRPC API. Preserve the decimal string
// previously sent to PostgreSQL, including for large validated amounts.
export const toMinor = (value: number) => {
	const parts = /^(?<whole>-?\d+)(?:\.(?<fraction>\d{1,2}))?$/.exec(
		value.toString(),
	)?.groups;
	if (!parts) {
		throw new TRPCError({
			code: "BAD_REQUEST",
			message: "Money must have at most two decimal places.",
		});
	}
	const { whole, fraction = "" } = parts;
	return BigInt(`${whole}${fraction.padEnd(2, "0")}`);
};

export const toMajor = (minor: bigint | string) => Number(`${minor}e-2`);
