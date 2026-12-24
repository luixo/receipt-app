import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import playwright from "playwright-core/package.json" with { type: "json" };
import { GenericContainer, Wait } from "testcontainers";

import { urlSettings } from "~tests/frontend/consts";

const port = 3000;

class PlaywrightContainer extends GenericContainer {
	public constructor() {
		super(`mcr.microsoft.com/playwright:v${playwright.version}`);
		this.withExposedPorts(port);
		this.hostConfig.Init = true;
		// withExposedPorts alone publishes the unauthenticated server on all interfaces.
		this.hostConfig.PortBindings = {
			[`${port}/tcp`]: [{ HostIp: "127.0.0.1", HostPort: "0" }],
		};
	}
}

const startBrowsers = async () => {
	if (
		process.env.PW_TEST_CONNECT_WS_ENDPOINT ||
		process.env.PW_DOCKER === "false"
	) {
		return;
	}

	// Use the installed CLI without sharing the checkout or installing packages in Docker.
	const coreDir = path.dirname(
		fileURLToPath(import.meta.resolve("playwright-core")),
	);
	const endpoint = randomUUID();
	const container = await new PlaywrightContainer()
		.withUser("pwuser")
		.withSharedMemorySize(1024 ** 3)
		.withBindMounts([
			{ source: coreDir, target: "/playwright-core", mode: "ro" },
		])
		.withCommand([
			"node",
			"/playwright-core/cli.js",
			"run-server",
			"--host=0.0.0.0",
			`--port=${port}`,
			`--path=/${endpoint}`,
		])
		.withWaitStrategy(Wait.forHttp("/", port))
		.start();

	process.env.PW_TEST_CONNECT_WS_ENDPOINT = `ws://${container.getHost()}:${container.getMappedPort(port)}/${endpoint}`;
	// Keep localhost URLs and cookies intact, forwarding only the host app.
	process.env.PW_TEST_CONNECT_EXPOSE_NETWORK = `<loopback>:${urlSettings.port}`;

	return async () => {
		delete process.env.PW_TEST_CONNECT_WS_ENDPOINT;
		delete process.env.PW_TEST_CONNECT_EXPOSE_NETWORK;
		await container.stop();
	};
};

export default startBrowsers;
