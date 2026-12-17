export type ShowcaseType =
	| "buttons"
	| "user"
	| "links"
	| "inputs"
	| "dialog"
	| "skeleton"
	| "toggles"
	| "text"
	| "colors"
	| "misc";

export const showcases: Record<ShowcaseType, true> = {
	buttons: true,
	user: true,
	links: true,
	inputs: true,
	dialog: true,
	skeleton: true,
	toggles: true,
	text: true,
	colors: true,
	misc: true,
};
