import { env } from "~web/utils/env";

export const getUsageBalance = (usage?: {
	spent: string;
	limit: string | null;
	lastResetAt: Temporal.ZonedDateTime;
}) => {
	const monthStart = Temporal.Now.zonedDateTimeISO("UTC")
		.with({ day: 1 })
		.startOfDay();
	return {
		spent:
			usage && Temporal.ZonedDateTime.compare(usage.lastResetAt, monthStart) < 0
				? 0
				: Number(usage?.spent ?? 0),
		limit: Number(usage?.limit ?? env.INFERENCE_USAGE_LIMIT_USD),
	};
};
