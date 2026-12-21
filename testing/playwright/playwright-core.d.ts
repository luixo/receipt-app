// The WebP comparator used by toMatchSnapshot is exported without types.
declare module "playwright-core/lib/coreBundle" {
	import type { Expect } from "@playwright/test";

	export const utils: {
		getComparator: (
			mimeType: "image/webp",
		) => (
			actual: Buffer,
			expected: Buffer,
			options: Parameters<ReturnType<Expect>["toMatchSnapshot"]>[0],
		) => { errorMessage: string } | null;
	};
}
