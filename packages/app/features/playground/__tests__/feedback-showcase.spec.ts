import { expect } from "~tests/frontend/fixtures";

import { showcaseTest } from "./utils";

const test = showcaseTest("Feedback");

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
