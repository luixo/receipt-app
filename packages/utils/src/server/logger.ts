import {
	configureSync,
	getConfig,
	getConsoleSink,
	getLogger,
} from "@logtape/logtape";
import { getPrettyFormatter } from "@logtape/pretty";

export const getServerLogger = (service: string) => {
	if (getConfig() === null) {
		const format = getPrettyFormatter({
			timestamp: "time",
			properties: true,
			icons: false,
		});
		// oxlint-disable-next-line node/no-sync
		configureSync({
			sinks: {
				console: getConsoleSink({ formatter: format }),
			},
			loggers: [
				{ category: "receipt", lowestLevel: "info", sinks: ["console"] },
				{
					category: ["logtape", "meta"],
					lowestLevel: "warning",
					sinks: ["console"],
				},
			],
		});
	}
	return getLogger(["receipt", service]);
};
