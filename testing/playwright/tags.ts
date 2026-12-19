export const onlyOn = {
	biggest: { tag: "@only-biggest" },
	middle: { tag: "@only-middle" },
	smallest: { tag: "@only-smallest" },
};

export const skip = {
	firefox: { tag: "@skip-firefox" },
	// Pausing an SSR-prefetched query blocks navigation before the loading state can render.
	prefetchedLoading: { tag: "@skip-prefetched-loading" },
};
