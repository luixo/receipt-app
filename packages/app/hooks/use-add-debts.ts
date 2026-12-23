import React from "react";

import { useMutation } from "@tanstack/react-query";
import { partition } from "remeda";

import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import { useTrpcMutationStates } from "~app/hooks/use-trpc-mutation-state";
import type { TRPCMutationInput } from "~app/trpc";
import { useTRPC } from "~app/utils/trpc";
import { options as debtsAddOptions } from "~mutations/debts/add";

type Input = TRPCMutationInput<"debts.add">;
type Submission = {
	target: string | undefined;
	inputs: Input[];
};

export const useAddDebts = (target: string | undefined) => {
	const trpc = useTRPC();
	const [submission, setSubmission] = React.useState<Submission>();
	const inputs =
		submission && submission.target === target ? submission.inputs : [];
	const { mutateAsync } = useMutation(
		trpc.debts.add.mutationOptions(useTrpcMutationOptions(debtsAddOptions)),
	);
	const states = useTrpcMutationStates<"debts.add">(
		trpc.debts.add.mutationKey(),
		(input) => inputs.includes(input),
	);

	const send = async (debts: Input[], succeeded: Input[]) => {
		if (
			debts.length === 0 ||
			states.some(({ status }) => status === "pending")
		) {
			return;
		}
		const attempt = debts.map((input) => ({ ...input }));
		setSubmission({ target, inputs: [...succeeded, ...attempt] });
		await Promise.allSettled(attempt.map((input) => mutateAsync(input)));
	};

	return {
		submit: (debts: Input[]) => send(debts, []),
		retry: () => {
			// Inputs follow cache order: previous successes, then the latest attempt.
			const [failed, succeeded] = partition(
				inputs,
				(_, index) => states[index]?.status === "error",
			);
			return send(failed, succeeded);
		},
		states: states.length === inputs.length ? states : [],
	};
};
