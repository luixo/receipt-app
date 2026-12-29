import assert from "node:assert";

import { fixedTime } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

import { test } from "./utils";

test("Form", async ({
	page,
	mockBase,
	addButton,
	currencyInput,
	fillValidForm,
	expectScreenshotWithSchemes,
}) => {
	const { peers } = await mockBase();
	const [peer] = peers;
	assert.ok(peer);

	await page.navigate({ to: "/debts/add" });
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Add debt");
	await expect(currencyInput).toBeVisible();
	await expectScreenshotWithSchemes("empty");

	await fillValidForm(peer);
	await expect(addButton).toBeEnabled();
	await expectScreenshotWithSchemes("filled");
});

test.describe("Errors in form", onlyOn.biggest, () => {
	test("on field errors", async ({
		page,
		mockBase,
		amountInput,
		amountInputWrapper,
		noteInput,
		noteInputWrapper,
		expectScreenshotWithSchemes,
	}) => {
		await mockBase();

		await page.navigate({ to: "/debts/add" });

		await amountInput.fill("0");
		await amountInput.press("Tab");
		await expect(amountInput).toHaveAttribute("aria-invalid", "true");
		await expect(
			amountInputWrapper.getByText("Debt amount should be non-zero"),
		).toBeVisible();
		await expectScreenshotWithSchemes("amount-error", {
			locator: amountInputWrapper,
		});

		// fill then clear: isDirty stays true so the error renders; Tab blurs the field
		await noteInput.fill("x");
		await noteInput.fill("");
		await noteInput.press("Tab");
		await expectScreenshotWithSchemes("note-error", {
			locator: noteInputWrapper,
			pixelsPreset: "surface",
			shift: 30,
		});
	});
});

test.describe("'debts.add' mutation", () => {
	test("loading", async ({
		page,
		api,
		mockBase,
		addButton,
		fillValidForm,
		clearToasts,
		faker,
		expectScreenshotWithSchemes,
	}) => {
		const { peers } = await mockBase();
		const [peer] = peers;
		assert.ok(peer);

		const createPause = api.createPause();
		api.mockFirst("debts.add", async () => {
			await createPause.promise;
			return {
				id: faker.string.uuid(),
				updatedAt: fixedTime,
				reverseAccepted: false,
			};
		});

		await page.navigate({ to: "/debts/add" });
		await expect(page.getByRole("heading", { level: 1 })).toHaveText(
			"Add debt",
		);
		await fillValidForm(peer);
		await expect(addButton).toBeEnabled();

		await addButton.click();
		await clearToasts();
		await expectScreenshotWithSchemes("loading");
	});
});
