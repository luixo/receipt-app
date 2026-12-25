import type {
	ElementHandle,
	Expect,
	Locator,
	Page,
	PageScreenshotOptions,
	TestInfo,
} from "@playwright/test";
import { expect, mergeTests } from "@playwright/test";
import { Image, file } from "bun";
import { Jimp, JimpMime, PNGColorType, PNGFilterType, diff } from "jimp";
import assert from "node:assert";
import * as fs from "node:fs/promises";
import path from "node:path";
import { utils } from "playwright-core/lib/coreBundle";
import { invert, isNonNullish, mapValues } from "remeda";

import type { ColorMode } from "~app/utils/store/color-modes";

import { selectorsFixtures as selectorsTest } from "./selectors";
import { toastsFixtures as toastsTest } from "./toasts";

const RETRY_DELAY_MS = 165;
const BASELINE_CONFIRMATION_MS = 500;
const compareWebp = utils.getComparator("image/webp");

const PROBE_LENGTH = 20;
const MINIMUM_PROBE_RUN = 3;

type JimpImage = Awaited<ReturnType<typeof Jimp.fromBuffer>>;

const rootDir = path.join(import.meta.dirname, "../../..");

const mergeBoundingBoxes = (
	bbox1: BoundingBox,
	bbox2?: BoundingBox,
): BoundingBox => {
	if (!bbox2) {
		return bbox1;
	}
	const minX = Math.min(bbox1.x, bbox2.x);
	const minY = Math.min(bbox1.y, bbox2.y);
	const maxX = Math.max(bbox1.x + bbox1.width, bbox2.x + bbox2.width);
	const maxY = Math.max(bbox1.y + bbox1.height, bbox2.y + bbox2.height);
	return {
		x: minX,
		y: minY,
		width: maxX - minX,
		height: maxY - minY,
	};
};

const mergeClip = async (
	locators: Locator[],
	acc?: BoundingBox,
): Promise<BoundingBox> => {
	if (locators.length === 0) {
		return acc || { x: 0, y: 0, width: 0, height: 0 };
	}
	const [first, ...rest] = locators;
	assert.ok(first);
	const boundingBox = await first.boundingBox();
	if (!boundingBox) {
		throw new Error(
			`Expected to have boundingBox for the locator "${first.toString()}"`,
		);
	}
	return mergeClip(rest, mergeBoundingBoxes(boundingBox, acc));
};

const getPixelColor = ({
	image,
	boundingBox,
	location: [offsetX, offsetY],
	expandPixels = 0,
}: {
	image: JimpImage;
	boundingBox: BoundingBox;
	location: readonly [number, number];
	expandPixels?: number;
}) => {
	const { width, height } = boundingBox;
	const x = Math.floor(offsetX + expandPixels);
	const y = Math.floor(offsetY + expandPixels);
	if (x < 0 || y < 0 || x >= width || y >= height) {
		return;
	}
	const color = image.getPixelColor(x, y);
	// We currently ignore transparency component
	return `#${color.toString(16).padStart(8, "0").slice(0, 6)}` as const;
};

type BoundingBox = NonNullable<PageScreenshotOptions["clip"]>;
type ExpectedPixel = { rgb: `#${string}`; location: readonly [number, number] };

type PixelsPreset = keyof typeof pixelsPresetColors;

const pixelsPresetColors = {
	retroPanel: { light: "#ffffff", dark: "#101010" },
	surface: { light: "#ffffff", dark: "#181819" },
	email: { light: "#eaebed", dark: "#eaebed" },
	avatar: { light: "#f5f5f6", dark: "#060606" },
} satisfies Record<string, Record<ColorMode, `#${string}`>>;

type PixelShift =
	| number
	| readonly [number, number]
	| ((boundingBox: BoundingBox) => [number, number]);

const getExpectedPixel = (
	boundingBox: BoundingBox,
	colorMode: ColorMode,
	pixelsPreset?: PixelsPreset,
	shift: PixelShift = 0,
): ExpectedPixel => {
	const location =
		typeof shift === "function"
			? shift(boundingBox)
			: typeof shift === "number"
				? ([shift, shift] as [number, number])
				: shift;
	return {
		rgb: pixelsPreset
			? pixelsPresetColors[pixelsPreset][colorMode]
			: colorMode === "light"
				? "#ffffff"
				: "#000000",
		location,
	};
};

const findStablePixel = (pixels: string[], minimumRun = MINIMUM_PROBE_RUN) => {
	for (let start = 0; start < pixels.length; start += 1) {
		let end = start + 1;
		while (end < pixels.length && pixels[end] === pixels[start]) {
			end += 1;
		}
		if (end - start >= minimumRun) {
			// oxlint-disable-next-line typescript/no-non-null-assertion
			const color = pixels[start]!;
			return { color, location: [start, start] };
		}
	}
	return null;
};

const getPixelProbeHint = (pixels: string[], colorMode: ColorMode) => {
	const stable = findStablePixel(pixels);
	if (!stable) {
		return `No stable pixel found in the first ${PROBE_LENGTH} diagonal probes.`;
	}
	const color = stable.color.slice(0, 7);
	const preset = (
		invert(mapValues(pixelsPresetColors, (pair) => pair[colorMode])) as Record<
			string,
			PixelsPreset
		>
	)[color];
	return `[${colorMode}] Found stable pixel at [${stable.location.join(",")}]. ${preset ? `Do you want to use preset ${preset}?` : `It's a novel color ${color}.`}`;
};

const getPixelMatchErrors = ({
	image,
	boundingBox,
	getExpectedPixels,
	colorMode,
	expandPixels,
}: {
	image: JimpImage;
	boundingBox: BoundingBox;
	getExpectedPixels: GetExpectedPixels;
	colorMode: ColorMode;
	expandPixels?: number;
}) => {
	const pixelMatches = getExpectedPixels({ boundingBox }).map(
		({ rgb: expectedColor, location }) => {
			const actualColor = getPixelColor({
				image,
				boundingBox,
				location,
				expandPixels,
			});
			return { actualColor, expectedColor, location };
		},
	);
	return pixelMatches
		.map(({ actualColor, expectedColor, location: [x, y] }) => {
			if (!actualColor || actualColor === expectedColor) {
				return undefined;
			}
			return `Expected to have "${expectedColor}", got "${actualColor}" at (${x}, ${y}) in ${colorMode} mode.`;
		})
		.filter(isNonNullish);
};

const getImageBoundingBox = (image: JimpImage) => ({
	width: image.width,
	height: image.height,
	x: 0,
	y: 0,
});

const joinImagesHorizontally = (images: JimpImage[], color: number) => {
	const width = images.reduce((sum, image) => sum + image.width, 0);
	const height = Math.max(...images.map((image) => image.height));
	const canvas = new Jimp({ width, height, color });
	images.reduce((offsetX, image) => {
		if (image.colorSpace !== canvas.colorSpace || image.hasAlpha()) {
			canvas.composite(image, offsetX, 0);
		} else {
			// Opaque screenshots can be copied one RGBA row at a time without blending.
			const rowBytes = image.width * 4;
			for (let y = 0; y < image.height; y += 1) {
				image.bitmap.data.copy(
					canvas.bitmap.data,
					(y * width + offsetX) * 4,
					y * rowBytes,
					(y + 1) * rowBytes,
				);
			}
		}
		return offsetX + image.width;
	}, 0);
	return canvas;
};

const withExpansion = (boundingBox: BoundingBox, expansion = 0) => ({
	x: Math.max(boundingBox.x - expansion, 0),
	y: Math.max(boundingBox.y - expansion, 0),
	width: Math.min(boundingBox.width + 2 * expansion, Infinity),
	height: Math.min(boundingBox.height + 2 * expansion, Infinity),
});

type Capture = { buffer: Buffer; timestamp: number; image: JimpImage };

const matchesConfirmation = async (initial: Capture, later: Buffer) => {
	if (initial.buffer.equals(later)) {
		return true;
	}
	const before = initial.image;
	const after = await Jimp.fromBuffer(later);
	// Chromium can round border colors differently on a later repaint.
	return (
		before.width === after.width &&
		before.height === after.height &&
		diff(before, after, { threshold: 0.01, includeAA: true }).percent === 0
	);
};

const captureForSnapshot = async (
	testInfo: TestInfo,
	name: string,
	comparison: Parameters<typeof compareWebp>[2],
	capture: (confirmBaseline: boolean) => Promise<Buffer>,
) => {
	const { updateSnapshots } = testInfo.config;
	if (testInfo.project.ignoreSnapshots || updateSnapshots === "none") {
		return capture(false);
	}
	const baseline = file(testInfo.snapshotPath(name));
	if (!(await baseline.exists())) {
		return capture(true);
	}
	const snapshot = await capture(false);
	if (updateSnapshots !== "changed" && updateSnapshots !== "all") {
		return snapshot;
	}
	// toMatchSnapshot writes immediately in update mode, so check its write condition first.
	const expected = Buffer.from(await baseline.arrayBuffer());
	const needsUpdate =
		updateSnapshots === "all"
			? !snapshot.equals(expected)
			: compareWebp(snapshot, expected, comparison) !== null;
	return needsUpdate ? capture(true) : snapshot;
};

const stableScreenshot = async (
	{
		page,
		delayBetweenShots = RETRY_DELAY_MS,
		locator,
		expandPixels,
		getExpectedPixels,
		...options
	}: PageScreenshotOptions & {
		page: Page;
		delayBetweenShots?: number;
		locator?: Locator | Locator[];
		expandPixels?: number;
		getExpectedPixels: GetExpectedPixels;
	},
	colorMode: ColorMode,
	{
		testInfo,
		screenshotsDir,
		baselineName,
	}: {
		testInfo: TestInfo;
		screenshotsDir: string;
		baselineName?: string;
	},
): Promise<JimpImage> => {
	const capture = async () => {
		const clip = locator
			? withExpansion(
					await mergeClip(Array.isArray(locator) ? locator : [locator]),
					expandPixels,
				)
			: undefined;
		const buffer = await page.screenshot({ scale: "css", clip, ...options });
		return { buffer, clip, timestamp: performance.now() };
	};
	const deadline = options.timeout
		? performance.now() + options.timeout
		: Infinity;
	let previous: Capture | undefined = undefined;
	let pixelErrors: string[] = [];
	while (performance.now() < deadline) {
		const { buffer, clip, timestamp } = await capture();
		if (
			previous &&
			pixelErrors.length === 0 &&
			previous.timestamp !== timestamp &&
			previous.buffer.equals(buffer)
		) {
			if (baselineName) {
				// Give late UI changes a chance to appear before writing a baseline.
				// oxlint-disable-next-line playwright/no-wait-for-timeout
				await page.waitForTimeout(BASELINE_CONFIRMATION_MS);
				const confirmation = await capture();
				if (!(await matchesConfirmation(previous, confirmation.buffer))) {
					await testInfo.attach(`${colorMode}-initial`, {
						body: buffer,
						contentType: "image/png",
					});
					await testInfo.attach(`${colorMode}-later`, {
						body: confirmation.buffer,
						contentType: "image/png",
					});
					throw new Error(
						`The ${colorMode} screenshot for "${baselineName}" changed before saving. Assert the intended UI state before taking the screenshot.`,
					);
				}
			}
			return previous.image;
		}
		const changed = previous !== undefined && pixelErrors.length === 0;
		const image = await Jimp.fromBuffer(buffer);
		previous = { buffer, timestamp, image };
		pixelErrors = getPixelMatchErrors({
			image,
			boundingBox: clip || getImageBoundingBox(image),
			getExpectedPixels,
			colorMode,
			expandPixels,
		});
		if (baselineName || changed || pixelErrors.length !== 0) {
			// Space baseline samples apart so two captures of the same stale paint
			// don't count as a stable frame. Comparisons only wait on a mismatch.
			// oxlint-disable-next-line playwright/no-wait-for-timeout
			await page.waitForTimeout(delayBetweenShots);
		}
	}
	if (pixelErrors.length !== 0 && previous) {
		const { image } = previous;
		const failedScreenshotPath = path.join(
			screenshotsDir,
			path.relative(
				rootDir,
				testInfo.snapshotPath("failed-screenshot.png", {
					kind: "screenshot",
				}),
			),
		);
		await fs.mkdir(path.dirname(failedScreenshotPath), { recursive: true });
		await image.write(failedScreenshotPath);
		pixelErrors.push(
			`Use \`open ${path.relative(rootDir, failedScreenshotPath)}\` to see the failed screenshot`,
		);
		const pixels = Array.from(
			{ length: Math.min(PROBE_LENGTH, image.width, image.height) },
			(_, coordinate) =>
				`#${image.getPixelColor(coordinate, coordinate).toString(16).padStart(8, "0")}`,
		);
		pixelErrors.push(getPixelProbeHint(pixels, colorMode));
	} else {
		pixelErrors.push(`Can't stabilize ${colorMode} screenshot`);
	}
	throw new Error(
		["Timeout while waiting for a screenshot", ...pixelErrors].join("\n"),
	);
};

type GetExpectedPixels = (options: {
	boundingBox: BoundingBox;
}) => ExpectedPixel[];

type ScreenshotOptions = Omit<
	Parameters<typeof stableScreenshot>[0],
	"page" | "getExpectedPixels" | "locator"
> &
	(
		| { locator?: Locator | Locator[]; overlay?: never }
		| { overlay: Locator | Locator[]; locator?: never }
	) &
	Parameters<ReturnType<Expect>["toMatchSnapshot"]>[0] & {
		pixelsPreset?: PixelsPreset;
		shift?: PixelShift;
		noStickyMenuMask?: boolean;
		hideStickyMenu?: boolean;
	};

const getScreenshotOptions = ({ overlay, ...options }: ScreenshotOptions) => {
	if (!overlay) {
		return options;
	}
	// Playwright's rectangular masks would also cover the overlay.
	return {
		pixelsPreset: "surface" as const,
		shift: 12,
		...options,
		locator: overlay,
		noStickyMenuMask: true,
		style: `${options.style ?? ""}
			html { background: ${options.maskColor ?? "#ff00ff"} !important; }
			body, body :not([data-screenshot-overlay], [data-screenshot-overlay] *) {
				visibility: hidden !important;
			}
			[data-screenshot-overlay] { visibility: visible; }`,
	};
};

const markOverlay = (overlay: Locator, marked: boolean) =>
	overlay.evaluateAll((elements, enabled) => {
		for (const element of elements) {
			element.toggleAttribute("data-screenshot-overlay", enabled);
		}
	}, marked);

type ScreenshotsFixtures = {
	expectScreenshotWithSchemes: (
		name: string,
		options?: ScreenshotOptions,
	) => Promise<void>;
};

const test = mergeTests(selectorsTest, toastsTest);

type ScreenshotsWorkerFixtures = {
	screenshotsDir: string;
};

export const screenshotsFixtures = test.extend<
	ScreenshotsFixtures,
	ScreenshotsWorkerFixtures
>({
	screenshotsDir: [
		async ({}, use) =>
			use(path.join(rootDir, ".tmp", `pws-${process.env.PLAYWRIGHT_RUN_ID}`)),
		{ auto: true, scope: "worker" },
	],
	expectScreenshotWithSchemes: async (
		{ page, toast, stickyMenu, screenshotsDir },
		use,
		testInfo,
	) => {
		await use(
			async (
				name,
				{ maxDiffPixelRatio, maxDiffPixels = 3, threshold, ...options } = {},
			) => {
				const overlays = [options.overlay ?? []].flat();
				const {
					fullPage,
					mask = [],
					animations = "disabled",
					timeout = 5000,
					pixelsPreset,
					shift,
					noStickyMenuMask,
					hideStickyMenu,
					expandPixels,
					locator,
					...restScreenshotOptions
				} = getScreenshotOptions(options);
				await page.evaluate(() => document.fonts.ready);
				for (const overlay of overlays) {
					await overlay.first().waitFor({ state: "visible", timeout });
				}
				const toastTextContents = await toast.allTextContents();
				if (toastTextContents.length !== 0 && locator !== toast) {
					throw new Error(
						`There are visible toasts, please clear toasts before making a screenshot!\n${toastTextContents.map((text) => `Toast "${text}"`).join("\n")}`,
					);
				}
				// Keep screen baselines independent of the global picker in Regular.
				const styleHandles: ElementHandle<HTMLStyleElement>[] = [
					(await page.addStyleTag({
						content:
							"html:not([data-skin]) [data-theme-picker] { display: none; }",
					})) as ElementHandle<HTMLStyleElement>,
				];
				if (fullPage) {
					const expandContent = hideStickyMenu
						? `:has(> [data-testid="page-scroll"]) { height: auto !important; }
						   [data-testid="page-scroll"] { flex: none !important; }`
						: "";
					styleHandles.push(
						(await page.addStyleTag({
							content: `
							${expandContent}
							[data-testid="page-scroll"] { height: auto !important; overflow: visible !important }
							body:has([data-testid="page-scroll"]) { height: auto !important; }
							`,
						})) as ElementHandle<HTMLStyleElement>,
					);
				}
				if (hideStickyMenu) {
					styleHandles.push(
						(await page.addStyleTag({
							content: '[data-testid="sticky-menu"] { display: none; }',
						})) as ElementHandle<HTMLStyleElement>,
					);
				}
				try {
					for (const overlay of overlays) {
						await markOverlay(overlay, true);
					}
					const snapshotName = `${name}.webp`;
					const stickyMenuBoundingBox =
						noStickyMenuMask || hideStickyMenu
							? null
							: await stickyMenu.boundingBox();
					const getImage = async (
						colorMode: ColorMode,
						confirmBaseline: boolean,
					) => {
						await page.emulateMedia({ colorScheme: colorMode });
						const maskPixels = [
							noStickyMenuMask || hideStickyMenu
								? undefined
								: {
										rgb: "#ff00ff",
										location: stickyMenuBoundingBox
											? [stickyMenuBoundingBox.x, stickyMenuBoundingBox.y]
											: ([0, 0] as const),
									},
						].filter(isNonNullish) as ExpectedPixel[];
						return stableScreenshot(
							{
								page,
								fullPage,
								mask:
									noStickyMenuMask || hideStickyMenu
										? mask
										: [...mask, stickyMenu],
								animations,
								timeout,
								expandPixels,
								locator:
									locator === toast && toastTextContents.length > 1
										? await toast.all()
										: locator,
								...restScreenshotOptions,
								getExpectedPixels: ({ boundingBox }) => [
									getExpectedPixel(boundingBox, colorMode, pixelsPreset, shift),
									...maskPixels,
								],
							},
							colorMode,
							{
								testInfo,
								screenshotsDir,
								baselineName: confirmBaseline ? snapshotName : undefined,
							},
						);
					};
					const takeSnapshot = async (confirmBaseline: boolean) => {
						const lightImage = await getImage("light", confirmBaseline);
						const darkImage = await getImage("dark", confirmBaseline);
						const mergedImage = joinImagesHorizontally(
							[lightImage, darkImage],
							0x00_ff_00_ff,
						);
						// This PNG is only an intermediate for the lossless WebP encoder.
						const png = await mergedImage.getBuffer(JimpMime.png, {
							colorType: PNGColorType.COLOR_ALPHA,
							filterType: PNGFilterType.NONE,
							deflateLevel: 1,
							deflateStrategy: 0,
						});
						return new Image(png).webp({ lossless: true }).buffer();
					};

					const comparison = { maxDiffPixelRatio, maxDiffPixels, threshold };
					const snapshot = await captureForSnapshot(
						testInfo,
						snapshotName,
						comparison,
						takeSnapshot,
					);
					expect.soft(snapshot).toMatchSnapshot(snapshotName, comparison);
				} finally {
					try {
						for (const overlay of overlays) {
							await markOverlay(overlay, false);
						}
						for (const styleHandle of styleHandles) {
							await styleHandle.evaluate((style) => style.remove());
						}
					} catch {
						/* empty */
					}
				}
			},
		);
	},
});
