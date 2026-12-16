import lighthouse from "lighthouse";
import EventEmitter from "node:events";
import type { CDPSession } from "playwright";

import type { NavigationOptions, RouteTo } from "~app/utils/navigation";
import { setProxyHeaders } from "~tests/frontend/fixtures/page";
import { buildUrl } from "~utils/server/url";

import { apiFixtures as baseTest } from "./api";

type CategoryName =
	| "accessibility"
	| "best-practices"
	| "seo"
	| "agentic-browsing";

type Fixtures = {
	runAudit: <K extends RouteTo>(
		target: NavigationOptions<K>,
	) => Promise<Record<CategoryName, number>>;
};

const adaptCdpSession = (session: CDPSession) => {
	// Lighthouse expects Puppeteer's on/off API with named and wildcard events.
	// oxlint-disable-next-line unicorn/prefer-event-target
	const adaptedSession = Object.assign(new EventEmitter(), {
		id: () => "playwright-page",
		send: session.send.bind(session),
		detach: session.detach.bind(session),
	});
	session.on("event", ({ method, params }) => {
		adaptedSession.emit(method, params);
		adaptedSession.emit("*", method, params);
	});
	return adaptedSession;
};

export const lighthouseFixtures = baseTest.extend<Fixtures>({
	runAudit: async ({ page, api, baseURL }, use, testInfo) => {
		await use(async (target) => {
			await setProxyHeaders(page, api, baseURL);
			const result = await lighthouse(
				new URL(buildUrl(target), baseURL).toString(),
				{
					disableStorageReset: true,
					output: "html",
					logLevel: "error",
				},
				undefined,
				// Puppeteer page is not the same as Playwright page but similar enough to make it work
				{
					url: () => page.url(),
					target: () => ({
						createCDPSession: async () =>
							adaptCdpSession(await page.context().newCDPSession(page)),
					}),
				} as never,
			);
			if (!result) {
				throw new Error("Lighthouse returned no result");
			}
			await testInfo.attach("lighthouse-report", {
				body: result.report as string,
				contentType: "text/html",
			});
			// We don't return performance as it varies significantly across machines
			return {
				accessibility: result.lhr.categories.accessibility?.score ?? 0,
				"best-practices": result.lhr.categories["best-practices"]?.score ?? 0,
				seo: result.lhr.categories.seo?.score ?? 0,
				"agentic-browsing":
					result.lhr.categories["agentic-browsing"]?.score ?? 0,
			};
		});
	},
});
