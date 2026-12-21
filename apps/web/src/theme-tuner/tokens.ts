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
type BaseToken = {
	[K in Token]: (typeof parents)[K] extends null ? K : never;
}[Token];
type Pair = readonly [light: string, dark: string];
export type Preset = Record<BaseToken, Pair> & Partial<Record<Token, Pair>>;
export type Color = { l: number; c: number; h: number };
export type Palette = Record<Token, Color>;
export type Colors = Record<ColorMode, Palette>;

export const maxChroma = 0.4;
export const round = (value: number, digits = 6) =>
	Number(value.toFixed(digits));

export const hueOffset = (hue: number, base: number) =>
	round(((hue - base + 540) % 360) - 180);

const relativeColor = (color: Color, base: Color): Color => ({
	l: round(color.l - base.l),
	c: round(color.c - base.c),
	h: hueOffset(color.h, base.h),
});

export const resolveColor = (palette: Palette, token: Token): Color => {
	const color = palette[token];
	const parent = parents[token];
	if (!parent) {
		return color;
	}
	const base = resolveColor(palette, parent);
	return {
		l: Math.max(0, Math.min(100, base.l + color.l)),
		c: Math.max(0, base.c + color.c),
		h: (base.h + color.h + 360) % 360,
	};
};

export const readPalette = (
	probe: HTMLElement,
	mode: ColorMode,
	preset?: Preset,
): Palette => {
	probe.removeAttribute("style");
	probe.classList.toggle("light", mode === "light");
	probe.classList.toggle("dark", mode === "dark");
	if (preset) {
		for (const [name, parent] of entries(parents)) {
			probe.style.setProperty(
				`--${name}`,
				preset[name]?.[mode === "light" ? 0 : 1] ?? `var(--${parent})`,
			);
		}
	}
	const style = getComputedStyle(probe);
	const colors = mapValues(parents, (_, name) => {
		// Let the browser resolve aliases and relative colors before reading the channels.
		probe.style.setProperty("color", `oklch(from var(--${name}) l c h)`);
		const [l, c, h] = style.color.slice("oklch(".length, -1).split(" ");
		return {
			l: round(Number(l) * 100, 2),
			c: round(Number(c), 4),
			h: h === "none" ? 0 : round(Number(h), 2),
		};
	});
	return mapValues(parents, (parent, name) =>
		parent ? relativeColor(colors[name], colors[parent]) : colors[name],
	);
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
