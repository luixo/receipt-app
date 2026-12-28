import React from "react";

import { useMutation } from "@tanstack/react-query";

import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import type { TRPCMutationInput } from "~app/trpc";
import { useTRPC } from "~app/utils/trpc";
import { options as debtsAddOptions } from "~mutations/debts/add";

type Input = TRPCMutationInput<"debts.add">;
type Submission = {
	target: string | undefined;
	originalCount: number;
	failed?: Input[];
	onSuccess?: () => void;
};

const getStatus = (submission?: Submission) => {
	if (!submission) {
		return "idle" as const;
	}
	if (!submission.failed) {
		return "pending" as const;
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
		if (debts.length === 0 || status === "pending") {
			return;
		}
		const attempt = { target, originalCount, onSuccess };
		setSubmission(attempt);
		const results = await Promise.allSettled(
			debts.map((input) => mutateAsync(input)),
		);
		const failed = debts.filter(
			(_, index) => results[index]?.status === "rejected",
		);
		setSubmission((previous) =>
			previous === attempt ? { ...attempt, failed } : previous,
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
			if (current?.failed) {
				return send(current.failed, current.originalCount, current.onSuccess);
			}
		},
	};
};
