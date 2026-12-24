import "~utils/temporal-polyfill";
import { ImageName, getContainerRuntimeClient } from "testcontainers";
import type { TestProject } from "vitest/node";

import { serveTestRouter } from "~tests/utils/server";

import { appRouter, createCaller } from "./databases/router";

declare module "vitest" {
	// external interface extension
	// oxlint-disable-next-line typescript/consistent-type-definitions
	interface ProvidedContext {
		mailpitImage: string;
		routerConfig: {
			port: number;
		};
	}
}

const setup = async (context: TestProject) => {
	process.env.TZ = "GMT";
	const runtime = await getContainerRuntimeClient();
	const mailpitImage = ImageName.fromString("axllent/mailpit");
	await runtime.image.pull(mailpitImage);
	await runtime.image.inspect(mailpitImage);
	context.provide("mailpitImage", mailpitImage.string);

	const caller = createCaller({});
	await caller.setup({ maxDatabases: context.config.maxConcurrency });
	const server = serveTestRouter({ router: appRouter });
	context.provide("routerConfig", { port: Number(server.url.port) });
	return async () => {
		await server.stop(true);
		await caller.teardown();
	};
};

export default setup;
