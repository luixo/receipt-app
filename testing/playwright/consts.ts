import path from "node:path";
import { z } from "zod";

export const serverSettings = {
	// Changing timezone here, change it in `playwright/package.json` as well
	timezone: "UTC",
	locale: "ru-RU.utf8",
};

export const fixedTime = Temporal.ZonedDateTime.from("2020-01-01T00:00[UTC]");

// Timezone and locale on a client should differ from those on a server
// to verify no render mismatch on hydration
export const localSettings = {
	timezone: "America/Los_Angeles",
	locale: "en-US",
} satisfies typeof serverSettings;

const PORT = Number(process.env.PORT) || 3000;
export const urlSettings = {
	port: PORT,
	baseUrl: `http://localhost:${PORT}/`,
};

export const serverName = `PW:Server`;

export const coverageEnabled = z
	.stringbool()
	.default(false)
	.parse(process.env.COVERAGE);
export const coverageDir = path.join(import.meta.dirname, "coverage");
