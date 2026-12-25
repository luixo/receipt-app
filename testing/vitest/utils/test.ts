import { Faker, en, faker as globalFaker } from "@faker-js/faker";
import type { inferProcedureOutput } from "@trpc/server";
import type { RunnerTestCase } from "vitest";
import { test as originalTest } from "vitest";

import type { Database } from "~db/database";
import type { AppRouter } from "~tests/backend/databases/router";
import type { BotOptionsMock } from "~tests/backend/utils/mocks/bot";
import { getBotOptions } from "~tests/backend/utils/mocks/bot";
import type { CacheDbOptionsMock } from "~tests/backend/utils/mocks/cache-db";
import { getCacheDbOptions } from "~tests/backend/utils/mocks/cache-db";
import type { EmailOptionsMock } from "~tests/backend/utils/mocks/email";
import { getEmailOptions } from "~tests/backend/utils/mocks/email";
import type { ExchangeRateOptionsMock } from "~tests/backend/utils/mocks/exchange-rate";
import { getExchangeRateOptions } from "~tests/backend/utils/mocks/exchange-rate";
import type { LoggerMock } from "~tests/backend/utils/mocks/logger";
import type { S3OptionsMock } from "~tests/backend/utils/mocks/s3";
import { getS3Options } from "~tests/backend/utils/mocks/s3";
import { setSeed } from "~tests/utils/faker";

type FileContext = {
	logger: LoggerMock;
	database?: {
		connectionString: string;
		instance: Database;
		dump: () => Promise<inferProcedureOutput<AppRouter["dumpDatabase"]>>;
		truncate: () => Promise<
			inferProcedureOutput<AppRouter["truncateDatabase"]>
		>;
	};
};

declare module "vitest" {
	// external interface extension
	// oxlint-disable-next-line typescript/consistent-type-definitions
	interface RunnerTestSuite {
		fileContext: FileContext;
	}
}

type FakerContext = {
	getUuid: () => string;
	getTestUuid: () => string;
	getTestUserId: () => string;
};

type MockContext = {
	emailOptions: EmailOptionsMock;
	cacheDbOptions: CacheDbOptionsMock;
	exchangeRateOptions: ExchangeRateOptionsMock;
	s3Options: S3OptionsMock;
	botOptions: BotOptionsMock;
	baseUrl: string;
};

type MetaContext = {
	task: RunnerTestCase;
};

export type TestContext = FakerContext &
	MockContext &
	FileContext &
	MetaContext;
export type TestFixture = { ctx: TestContext };

const createStableFaker = (input: string) => {
	const instance = new Faker({ locale: en });
	setSeed(instance, input);
	return instance;
};

export const test = originalTest.extend<TestFixture>({
	ctx: async ({ task }, use) => {
		const { fileContext } = task.file;
		fileContext.logger.resetMessages();
		// Stable faker for handler UUIDs
		const handlerIdFaker = createStableFaker(task.name);
		// Stable faker for fixture UUIDs
		const testIdFaker = createStableFaker(task.name);
		const testId = task.name;
		// Regular faker to generate fake data in a test
		setSeed(globalFaker, testId);
		await use({
			emailOptions: getEmailOptions(),
			cacheDbOptions: getCacheDbOptions(),
			botOptions: getBotOptions(),
			exchangeRateOptions: getExchangeRateOptions(),
			s3Options: getS3Options(),
			getUuid: () => handlerIdFaker.string.uuid(),
			getTestUuid: () => testIdFaker.string.uuid(),
			getTestUserId: () => {
				// Skip the former salt draw to keep existing snapshot UUIDs stable.
				testIdFaker.string.hexadecimal({ length: 128 });
				return testIdFaker.string.uuid();
			},
			task,
			baseUrl: "http://receipt-app.test/",
			...fileContext,
		});
	},
});
