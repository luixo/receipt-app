import type { Faker } from "@faker-js/faker";
import { createHash } from "node:crypto";

const HASH_MAGNITUDE = 10 ** 30;

export const setSeed = (instance: Faker, input: string) => {
	const hash = createHash("sha1").update(input).digest("hex");
	// Node and Bun can round large hexadecimal strings differently in parseInt.
	instance.seed(Number(BigInt(`0x${hash}`)) / HASH_MAGNITUDE);
};
