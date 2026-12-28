import { expect } from "~tests/frontend/fixtures";

import { showcaseTest } from "./utils";

const test = showcaseTest("Feedback");

const heights = (elements: Element[]) =>
	elements.map((element) => element.getBoundingClientRect().height);

test("Skeletons reserve the same height as their controls", async ({
	page,
	showcaseGroup,
}) => {
	const group = showcaseGroup("Skeletons");
	const loading = group.getByTestId("loading-example");
	const loaded = group.getByTestId("loaded-example");
	await expect(loading.first()).toBeVisible();
	for (const width of [390, 840]) {
		await page.setViewportSize({ width, height: 900 });
		expect(await loading.evaluateAll(heights)).toEqual(
			await loaded.evaluateAll(heights),
		);
	}
});

test("Email verification alert previews a resend without sending email", async ({
	showcaseSection,
	snapshotQueries,
}) => {
	const alert = showcaseSection("Email verification alert").getByRole("alert");
	await expect(alert).toHaveAccessibleName("Your email is not verified!");
	await snapshotQueries(async () => {
		await alert.getByRole("button", { name: "Resend email" }).click();
		await expect(alert).toHaveAccessibleName(
			"Email successfully sent to alex@example.com!",
		);
	});
});
