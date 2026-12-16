import { Temporal } from "@js-temporal/polyfill";

if (!("Temporal" in globalThis)) {
	(globalThis as unknown as { Temporal: typeof Temporal }).Temporal = Temporal;
}
