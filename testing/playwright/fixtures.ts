import { test as baseTest, mergeTests } from "@playwright/test";

import { apiFixtures } from "./fixtures/api";
import { browserFixtures } from "./fixtures/browser";
import { cacheFixtures } from "./fixtures/cache";
import { consoleFixtures } from "./fixtures/console";
import { coverageFixtures } from "./fixtures/coverage";
import { currencyFixtures } from "./fixtures/currency";
import { dateInputFixtures } from "./fixtures/date-input";
import { formFixtures } from "./fixtures/form";
import { lighthouseFixtures } from "./fixtures/lighthouse";
import { mockFixtures } from "./fixtures/mock";
import { pageFixtures } from "./fixtures/page";
import { queriesFixtures } from "./fixtures/queries";
import { screenshotsFixtures } from "./fixtures/screenshots";
import { selectorsFixtures } from "./fixtures/selectors";
import { telegramFixtures } from "./fixtures/telegram";
import { toastsFixtures } from "./fixtures/toasts";
import { tooltipFixtures } from "./fixtures/tooltip";

export const test = mergeTests(
	baseTest,
	currencyFixtures,
	dateInputFixtures,
	mockFixtures,
	tooltipFixtures,
	screenshotsFixtures,
	consoleFixtures,
	browserFixtures,
	selectorsFixtures,
	toastsFixtures,
	apiFixtures,
	pageFixtures,
	queriesFixtures,
	cacheFixtures,
	formFixtures,
	coverageFixtures,
	lighthouseFixtures,
	telegramFixtures,
);
export { expect } from "@playwright/test";
