import { test } from "./receipt-name-input.utils";

test("Invalid receipt name", async ({
	openNameEditor,
	nameInput,
	nameInputWrapper,
	expectScreenshotWithSchemes,
	skip,
}, testInfo) => {
	skip(testInfo, "only-biggest");
	await openNameEditor();
	await nameInput.fill("A");
	await expectScreenshotWithSchemes("invalid-name", {
		locator: nameInputWrapper,
		shift: ({ height }) => [0, height - 1],
	});
});
