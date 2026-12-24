export const onlyOn = {
	biggest: { tag: "@only-biggest" },
	middle: { tag: "@only-middle" },
	smallest: { tag: "@only-smallest" },
	mobile: { tag: "@only-mobile" },
};

export const skip = {
	// Pausing an SSR-prefetched query blocks navigation before the loading state can render.
	prefetchedLoading: { tag: "@skip-prefetched-loading" },
};
