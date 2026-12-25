// oxlint-disable vitest/require-top-level-describe
import { createTRPCClient, httpBatchStreamLink } from "@trpc/client";
import { createInstance } from "i18next";
import * as timekeeper from "timekeeper";
import { beforeAll, beforeEach, expect, inject } from "vitest";
import { z } from "zod";

import { getValidatorMessageFactory, validatorLocales } from "~app/utils/i18n";
import { baseLanguage } from "~app/utils/i18n-data";
import { getDatabase } from "~db/database";
import { freezeTemporal } from "~tests/utils/temporal-freeze";
import { transformer } from "~utils/transformer";
import type { Writeable } from "~utils/types";
import baseDefault from "~web/public/locales/en/default.json" with { type: "json" };

import { makeConnectionString } from "./databases/connection";
import type { appRouter } from "./databases/router";
import { getLogger } from "./utils/mocks/logger";

// Vite overwrites the root Vitest environment's BASE_URL with its asset path ("/").
process.env.BASE_URL = "https://receipt.test/";

const { port } = inject("routerConfig");
const client = createTRPCClient<typeof appRouter>({
	links: [
		httpBatchStreamLink({ url: `http://localhost:${port}`, transformer }),
	],
});

const databaseIgnoredFiles = [/api\/trpc/];

// Keep random salts out of snapshots, after comparing the actual database rows.
expect.addSnapshotSerializer({
	test: (value) => typeof value === "string" && value.startsWith("$argon2id$"),
	serialize: () => '"<Argon2id hash>"',
});

const setupI18n = async () => {
	const i18n = createInstance();
	await i18n.init({
		lng: baseLanguage,
		resources: { [baseLanguage]: { default: baseDefault } },
		defaultNS: "default",
	});
	const { default: locale } = await validatorLocales[baseLanguage]();
	z.config({
		...locale(),
		customError: getValidatorMessageFactory(i18n, baseLanguage),
	});
};

beforeAll(
	// oxlint-disable-next-line no-empty-pattern
	async ({}, fileOrSuite) => {
		await setupI18n();
		const logger = getLogger();
		const filepath =
			"filepath" in fileOrSuite ? fileOrSuite.filepath : undefined;
		if (
			filepath &&
			databaseIgnoredFiles.some((regexp) => regexp.test(filepath))
		) {
			const file = fileOrSuite as Writeable<typeof fileOrSuite>;
			file.fileContext = { logger };
			return;
		}
		const { databaseName, connectionData } = await client.lockDatabase.mutate();
		const connectionString = makeConnectionString(connectionData, databaseName);
		const database = getDatabase({
			logger,
			connectionString,
			max: 4,
		});
		if (filepath) {
			// Metadata is not serializable though `file` reference stays on the run
			// see https://vitest.dev/advanced/metadata
			const file = fileOrSuite as Writeable<typeof fileOrSuite>;
			file.fileContext = {
				logger,
				database: {
					connectionString,
					instance: database,
					dump: () => client.dumpDatabase.mutate({ databaseName }),
					truncate: () => client.truncateDatabase.mutate({ databaseName }),
				},
			};
		}
		return async () => {
			await database.destroy();
			await client.releaseDatabase.mutate({ databaseName });
		};
	},
	Temporal.Duration.from({ seconds: 10 }).total("milliseconds"),
);

beforeEach(({ task }) => {
	// oxlint-disable-next-line eslint-js/no-restricted-syntax
	timekeeper.freeze(new Date("2020-01-01"));
	freezeTemporal(Temporal.PlainDateTime.from("2020-01-01T00:00:00"));
	return async () => {
		timekeeper.reset();
		if (task.file.fileContext.database) {
			await task.file.fileContext.database.truncate();
		}
	};
});
