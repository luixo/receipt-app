import { entries, mapValues } from "remeda";

import type { ColorMode } from "~app/utils/store/color-modes";

// Parents precede their dependents. HeroUI's color-mix() tokens already follow these.
export const parents = {
	accent: null,
	"accent-foreground": null,
	focus: "accent",
	success: null,
	warning: null,
	danger: null,
	"success-foreground": "success",
	"warning-foreground": "warning",
	"danger-foreground": "accent-foreground",
	"color-credit": "success",
	"color-debit": "danger",
	"color-credit-foreground": "success-foreground",
	"color-debit-foreground": "danger-foreground",
	background: null,
	surface: "background",
	"surface-secondary": "surface",
	"surface-tertiary": "surface",
	overlay: "surface",
	"field-background": "surface",
	segment: "surface",
	default: "background",
	border: "background",
	separator: "border",
	scrollbar: "border",
	foreground: null,
	muted: "foreground",
	"field-placeholder": "muted",
	"field-foreground": "foreground",
	"default-foreground": "foreground",
	"surface-foreground": "foreground",
	"surface-secondary-foreground": "surface-foreground",
	"surface-tertiary-foreground": "surface-foreground",
	"overlay-foreground": "foreground",
	"segment-foreground": "foreground",
} as const;

export type Token = keyof typeof parents;
export type Color = { l: number; c: number; h: number };
type Palette = Record<Token, Color>;
export type Colors = Record<ColorMode, Palette>;

const round = (value: number, digits = 6) => Number(value.toFixed(digits));

export const readPalette = (probe: HTMLElement, mode: ColorMode): Palette => {
	probe.classList.toggle("light", mode === "light");
	probe.classList.toggle("dark", mode === "dark");
	const style = getComputedStyle(probe);
	const colors = mapValues(parents, (_, name) => {
		// Let the browser resolve aliases and relative colors before reading the channels.
		probe.style.setProperty("color", `oklch(from var(--${name}) l c h)`);
		const [l, c, h] = style.color.slice("oklch(".length, -1).split(" ");
		return {
			l: round(Number(l) * 100, 2),
			c: round(Number(c), 4),
			h: round(Number(h), 2),
		};
	});
	return mapValues(parents, (parent, name) => {
		const color = colors[name];
		if (!parent) {
			return color;
		}
		const base = colors[parent];
		return {
			l: round(color.l - base.l),
			c: round(color.c - base.c),
			h: round(((color.h - base.h + 540) % 360) - 180),
		};
	});
};

const offset = (channel: string, delta: number) =>
	delta === 0 ? channel : `calc(${channel} + ${round(delta)})`;

const colorValue = ({ l, c, h }: Color, parent: Token | null) => {
	if (!parent) {
		return `oklch(${l}% ${c} ${h})`;
	}
	const base = `var(--${parent})`;
	return l === 0 && c === 0 && h === 0
		? base
		: `oklch(from ${base} ${offset("l", l / 100)} ${offset("c", c)} ${offset("h", h)})`;
};

export const channelGradient = (
	token: Token,
	channel: keyof Color,
	color: Color,
	max: number,
) => {
	const parent = parents[token];
	if (channel === "h") {
		// Show the hue wheel even for near-neutral colors.
		const start = parent
			? `oklch(from var(--${parent}) 0.7 0.16 calc(h + 180))`
			: "oklch(70% 0.16 0)";
		return `linear-gradient(to right in oklch longer hue, ${start}, ${start})`;
	}
	const stops = [0, 0.25, 0.5, 0.75, 1].map((position) =>
		colorValue(
			{ ...color, [channel]: (parent ? 2 * position - 1 : position) * max },
			parent,
		),
	);
	return `linear-gradient(to right in oklab, ${stops.join(", ")})`;
};

const rule = (selector: string, declarations: string[]) =>
	declarations.length === 0
		? ""
		: `${selector} {\n\t${declarations.join("\n\t")}\n}`;

export const colorCss = (
	mode: ColorMode,
	palette: Palette,
	original: Palette,
) => {
	const changed = new Set<Token>();
	const declarations: string[] = [];
	for (const [name, parent] of entries(parents)) {
		const color = palette[name];
		const { l, c, h } = original[name];
		if (
			color.l !== l ||
			color.c !== c ||
			color.h !== h ||
			(parent && changed.has(parent))
		) {
			changed.add(name);
			declarations.push(`--${name}: ${colorValue(color, parent)};`);
		}
	}
	// app.css paints the page white/black until the background is customized.
	if (changed.has("background")) {
		declarations.push("& body { background-color: var(--background); }");
	}
	return rule(`:root.${mode}`, declarations);
};

export const dimensions = {
	radius: { label: "Base radius", max: 20 },
	"field-radius": { label: "Field radius", max: 32 },
	"field-border-width": { label: "Field border", max: 6 },
	"ring-offset-width": { label: "Focus offset", max: 8 },
	spacing: { label: "Spacing unit", max: 8 },
};

export const readDimensions = () => {
	const style = getComputedStyle(document.documentElement);
	const rem = Number(style.fontSize.replace("px", ""));
	return mapValues(dimensions, (_, name) => {
		const value = style.getPropertyValue(`--${name}`).trim();
		return value.endsWith("rem")
			? Number(value.slice(0, -3)) * rem
			: Number(value.replace("px", ""));
	});
};

// HeroUI applies these as Tailwind utilities, without a dedicated theme variable.
export const paddings = {
	Card: { selector: ".card", property: "padding", units: 4 },
	"Button X": {
		selector: ".button:not(.button--icon-only, .button--sm)",
		property: "padding-inline",
		units: 4,
	},
	"Field X": {
		selector:
			".input, .textarea, .input-group__input, .input-group__prefix, .input-group__suffix",
		property: "padding-inline",
		units: 3,
	},
	"Field Y": {
		selector: ".input, .textarea, .input-group__input",
		property: "padding-block",
		units: 2,
	},
};

export type Sizes = Partial<
	Record<keyof typeof dimensions | keyof typeof paddings, number>
>;

export const sizeCss = (sizes: Sizes) => {
	const variables: string[] = [];
	const components: string[] = [];
	for (const [name, value] of entries(sizes)) {
		if (name in paddings) {
			const { selector, property } = paddings[name as keyof typeof paddings];
			components.push(`${selector} { ${property}: ${value}px; }`);
		} else {
			variables.push(`--${name}: ${value}px;`);
		}
	}
	if ((sizes["field-border-width"] ?? 0) > 0) {
		variables.push("--field-border: var(--border);");
	}
	return [rule(":root", variables), rule("@layer components", components)]
		.filter(Boolean)
		.join("\n\n");
};
