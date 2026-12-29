import React from "react";

import { useMutation } from "@tanstack/react-query";
import { isTRPCClientError } from "@trpc/client";

import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import type { AppRouter, TRPCMutationInput } from "~app/trpc";
import { useTRPC } from "~app/utils/trpc";
import { options as debtsAddOptions } from "~mutations/debts/add";

type Input = TRPCMutationInput<"debts.add">;
type Submission = {
	target: string | undefined;
	originalCount: number;
	failed?: Input[] | "unknown";
	onSuccess?: () => void;
};

const getStatus = (submission?: Submission) => {
	if (!submission) {
		return "idle" as const;
	}
	if (submission.failed === undefined) {
		return "pending" as const;
	}
	if (submission.failed === "unknown") {
		return "unknown" as const;
	}
	if (submission.failed.length === 0) {
		return "success" as const;
	}
	return submission.failed.length === submission.originalCount
		? ("error" as const)
		: ("partial" as const);
};

export const useAddDebts = (target: string | undefined) => {
	const trpc = useTRPC();
	const [submission, setSubmission] = React.useState<Submission>();
	const current = submission?.target === target ? submission : undefined;
	const status = getStatus(current);
	const { mutateAsync } = useMutation(
		trpc.debts.add.mutationOptions(useTrpcMutationOptions(debtsAddOptions)),
	);

	const send = async (
		debts: Input[],
		originalCount: number,
		onSuccess?: () => void,
	) => {
		if (debts.length === 0 || status === "pending" || status === "unknown") {
			return;
		}
		const attempt = { target, originalCount, onSuccess };
		setSubmission(attempt);
		const results = await Promise.allSettled(
			debts.map((input) => mutateAsync(input)),
		);
		// A lost response is not proof that the server rejected the write.
		const unknown = results.some((result) => {
			if (result.status === "fulfilled") {
				return false;
			}
			const error: unknown = result.reason;
			const data = isTRPCClientError<AppRouter>(error) ? error.data : undefined;
			return (
				!data ||
				data.httpStatus >= 500 ||
				data.code === "TIMEOUT" ||
				data.code === "CLIENT_CLOSED_REQUEST"
			);
		});
		const failed = debts.filter(
			(_, index) => results[index]?.status === "rejected",
		);
		setSubmission((previous) =>
			previous === attempt
				? { ...attempt, failed: unknown ? "unknown" : failed }
				: previous,
		);
		if (failed.length === 0) {
			onSuccess?.();
		}
	};

	return {
		status,
		submit: (debts: Input[], onSuccess?: () => void) =>
			send(debts, debts.length, onSuccess),
		retry: () => {
			if (current && Array.isArray(current.failed)) {
				return send(current.failed, current.originalCount, current.onSuccess);
			}
		},
	};
};
