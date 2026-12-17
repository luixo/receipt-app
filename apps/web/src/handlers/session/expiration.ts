const SESSION_EXPIRATION_DURATION = { days: 30 };
export const SESSION_REFRESH_DURATION = Temporal.Duration.from(
	SESSION_EXPIRATION_DURATION,
).subtract({ days: 2 });

export const getExpirationDate = () =>
	Temporal.Now.zonedDateTimeISO().add(SESSION_EXPIRATION_DURATION);
