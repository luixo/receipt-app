import { Faker, en } from "@faker-js/faker";
import { test } from "@playwright/test";

import { fixedTime } from "~tests/frontend/consts";
import { addAttachment } from "~tests/frontend/utils/test-info";
import { setSeed } from "~tests/utils/faker";

type MockFixtures = {
	faker: Faker;
	reportFakerData: void;
};

export const mockFixtures = test.extend<MockFixtures>({
	faker: async ({}, use, testInfo) => {
		const localFaker = new Faker({ locale: [en] });
		localFaker.setDefaultRefDate(fixedTime.epochMilliseconds);
		// Remove first element as it is a file name
		setSeed(localFaker, testInfo.titlePath.slice(1).join(" / "));
		await use(localFaker);
	},
	reportFakerData: [
		async ({ faker }, use, testInfo) => {
			await use();
			if (testInfo.status !== testInfo.expectedStatus) {
				await addAttachment(testInfo, "faker-data", { seedId: faker.seed() });
			}
		},
		{ auto: true },
	],
});
