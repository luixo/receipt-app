import { visualShowcase } from "./utils";

const { test, cases } = visualShowcase("People");

for (const { name, details, group } of cases) {
	test(name, details, ({ expectGroupScreenshot }) =>
		expectGroupScreenshot(group),
	);
}
