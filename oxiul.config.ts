import type { Config } from "@oxiul/configs";

import { workflows } from "./.github/workflows.ts";

const config: Config = {
	preCommitCommands: ["bun install --frozen-lockfile", "bun oxiul:verify"],
	verify: {
		minBunVersion: "1.5.0",
		scripts: { "lint:fix": "bun lint --fix" },
		verificationScripts: { lint: "bun lint", typecheck: "bun check -i" },
	},
	workflows,
};

export default config;
