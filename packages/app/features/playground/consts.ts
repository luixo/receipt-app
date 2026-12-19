export const showcaseTabs = [
	"buttons",
	"user",
	"links",
	"inputs",
	"numbers",
	"dialog",
	"skeleton",
	"toggles",
	"text",
	"colors",
	"icons",
	"misc",
] as const;
export type ShowcaseTab = (typeof showcaseTabs)[number];

export const buttonVariants = [
	"primary",
	"secondary",
	"tertiary",
	"outline",
	"ghost",
	"danger",
	"danger-soft",
] as const;
