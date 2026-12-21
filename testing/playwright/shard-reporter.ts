import type { Reporter } from "@playwright/test/reporter";
import { partition } from "remeda";

const preprocess: NonNullable<Reporter["preprocess"]> = ({
	config,
	suite,
	testRun,
}) => {
	if (!config.shard) {
		return Promise.resolve();
	}
	const { current, total } = config.shard;
	// Lighthouse audits are much slower and otherwise all land on the last shard.
	const groups = partition(
		suite.allTests(),
		(test) => test.parent.project()?.name === "lighthouse",
	);
	if (groups.some((tests) => tests.length === 0)) {
		return Promise.resolve();
	}

	testRun.skipSharding();
	for (const tests of groups) {
		const start = Math.floor(((current - 1) * tests.length) / total);
		const end = Math.floor((current * tests.length) / total);
		for (const [index, test] of tests.entries()) {
			if (index < start || index >= end) {
				testRun.exclude(test);
			}
		}
	}
	return Promise.resolve();
};

class ShardReporter implements Reporter {
	public preprocess = preprocess;
}

export default ShardReporter;
