import { onlyOn } from "~tests/frontend/tags";

import { test } from "./receipt-name-input.utils";

test(
	"Invalid receipt name",
	onlyOn.biggest,
	async ({
		openNameEditor,
		nameInput,
		nameInputWrapper,
		expectScreenshotWithSchemes,
	}) => {
		await openNameEditor();
		await nameInput.fill("A");
		await expectScreenshotWithSchemes("invalid-name", {
			locator: nameInputWrapper,
			pixelsPreset: "surface",
			shift: 8,
		});
	},
);
