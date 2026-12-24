import { visualShowcase } from "./utils";

const { test, cases } = visualShowcase("Styles");

for (const { name, details, group } of cases) {
	test(name, details, ({ expectGroupScreenshot }) =>
		expectGroupScreenshot(group),
	);
}
