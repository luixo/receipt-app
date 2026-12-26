import { expect } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

import { visualShowcase } from "./utils";

const { test, cases } = visualShowcase("Feedback");

for (const { name, details, group } of cases) {
	test(
		name,
		group.title === "Skeletons" ? {} : details,
		({ expectGroupScreenshot }) => expectGroupScreenshot(group),
	);
}

test(
	"Stacked toasts with a long message",
	onlyOn.biggest,
	async ({ page, toast, expectScreenshotWithSchemes }) => {
		await page.getByRole("button", { name: "Success" }).click();
		await page.getByRole("button", { name: "Reminder" }).click();
		await page.mouse.move(0, 0);
		await expect(toast).toHaveCount(2);
		const options = {
			overlay: toast,
			shift: [100, 12],
		} as const;
		await expectScreenshotWithSchemes("toast-stack", options);
		await toast.filter({ hasText: "Reminder" }).hover();
		await expectScreenshotWithSchemes("toast-expanded", {
			...options,
			expandPixels: 6,
		});
	},
);

for (const title of ["Success", "Warning", "Error"] as const) {
	test(
		`${title} toast`,
		onlyOn.biggest,
		async ({ page, toast, expectScreenshotWithSchemes }) => {
			await page.getByRole("button", { name: title, exact: true }).click();
			await expectScreenshotWithSchemes(`toast/${title.toLowerCase()}`, {
				overlay: toast,
			});
		},
	);
}
