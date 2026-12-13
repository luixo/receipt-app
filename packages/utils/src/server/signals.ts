export const setupStopSignals = (getStopPromise: () => Promise<void>) => {
	let stopping = false;
	const shutdown = () => {
		if (stopping) {
			return;
		}
		stopping = true;
		// oxlint-disable-next-line no-console
		console.log("Shutting down, please wait...");
		void getStopPromise()
			.catch(() => {
				/* empty */
			})
			.then(() => {
				// oxlint-disable-next-line unicorn/no-process-exit
				process.exit();
			});
	};
	process.on("SIGINT", shutdown);
	process.on("SIGTERM", shutdown);
};
