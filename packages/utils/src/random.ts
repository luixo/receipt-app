import React from "react";

import { uniformInt } from "pure-rand/distribution/uniformInt";
import { congruential32 } from "pure-rand/generator/congruential32";

const stringToSeed = (value: string) =>
	/* oxlint-disable no-bitwise */
	value.split("").reduce(
		// oxlint-disable-next-line typescript/no-non-null-assertion
		(hash, char) => Math.imul(hash ^ char.codePointAt(0)!, 0x01_00_01_93),
		0x81_1c_9d_c5,
	) >>> 0;
/* oxlint-enable no-bitwise */

export const useRandom = () => {
	const rng = congruential32(stringToSeed(React.useId()));
	return (from: number, to: number) => uniformInt(rng, from, to);
};

type RandomInteger = ReturnType<typeof useRandom>;

const shuffle = <T>(items: readonly T[], random: RandomInteger) =>
	items.reduce<T[]>((shuffled, item) => {
		shuffled.splice(random(0, shuffled.length), 0, item);
		return shuffled;
	}, []);

export const sample = <T>(
	items: readonly T[],
	count: number,
	random: RandomInteger,
) => shuffle(items, random).slice(0, Math.max(0, count));
