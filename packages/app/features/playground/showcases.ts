import type React from "react";

export const showcases = {
	Buttons: [
		{
			title: "Button styles",
			sections: ["Individual buttons", "Button groups"],
		},
		{
			title: "Receipt actions",
			sections: ["Save button", "Adjust shares", "Remove buttons"],
		},
	],
	Inputs: [
		{
			title: "Text fields",
			sections: ["Basic text inputs", "Multiline text, passwords and icons"],
		},
		{ title: "Field states", sections: ["Pending edits", "Validation"] },
		{ title: "Search", sections: ["Search bar", "Autocomplete"] },
		{ title: "Forms", sections: ["Date inputs", "Form submission"] },
		{ title: "Images", sections: ["File picker", "Image cropper"] },
	],
	Controls: [
		{ title: "Toggles", sections: ["Checkboxes", "Switches"] },
		{
			title: "Selection",
			sections: ["Single and multiple selection", "Who paid"],
		},
		{ title: "Numbers", sections: ["Number inputs", "Sliders"] },
	],
	Navigation: [
		{
			title: "Links",
			sections: ["Text links", "Back link", "Button links", "Card link"],
		},
		{ title: "Browsing", sections: ["Scrollable tabs", "Pagination"] },
	],
	Overlays: [
		{ title: "Dialogs", sections: ["Modal dialogs", "Confirmation dialogs"] },
		{ title: "Popovers", sections: ["Dropdown menu", "Tooltip"] },
		{ title: "Loading", sections: ["Loading spinners", "Loading overlay"] },
	],
	Feedback: [
		{
			title: "Notifications",
			sections: ["Email verification alert", "Toast notifications"],
		},
		{
			title: "Status indicators",
			sections: ["Avatar badges", "Count badges", "Debt sync status"],
		},
		{
			title: "Skeletons",
			sections: [
				"Text placeholder",
				"Avatar placeholder",
				"Text field placeholder",
				"Date field placeholder",
				"Number field placeholder",
				"Switch placeholder",
			],
		},
	],
	Layout: [
		{ title: "Cards", sections: ["Card variants", "Accordion"] },
		{
			title: "Empty and error states",
			sections: ["Empty state", "Error with retry"],
		},
		{
			title: "Structure",
			sections: ["Styled container", "Divider", "Scrollable area"],
		},
	],
	People: [
		{
			title: "Avatars",
			sections: ["Avatar sizes and fallbacks", "Avatar groups"],
		},
		{ title: "Profiles", sections: ["User profiles", "Peer profiles"] },
	],
	Styles: [
		{
			title: "Text",
			sections: [
				"Typography",
				"Wrapping and truncation",
				"Highlighted text",
				"App version",
			],
		},
		{ title: "Color pairs", sections: ["Background and foreground colors"] },
		{ title: "Icon library", sections: ["Available icons"] },
	],
} as const;

export type ShowcaseTab = keyof typeof showcases;
export type Group<T extends ShowcaseTab> = (typeof showcases)[T][number];
export type Section<T extends ShowcaseTab> = Group<T>["sections"][number];
export type Examples<T extends ShowcaseTab> = Record<
	Section<T>,
	React.ComponentType
>;
