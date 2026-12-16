import { hashKey, useMutation } from "@tanstack/react-query";

import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import type { TRPCMutationInput } from "~app/trpc";
import { useTRPC } from "~app/utils/trpc";
import { options } from "~mutations/debts/add-group";
import { getRandomUUID } from "~utils/crypto";

export const useDebtGroup = () => {
	const trpc = useTRPC();
	const mutation = useMutation(
		trpc.debts.addGroup.mutationOptions(useTrpcMutationOptions(options)),
	);
	const submit = async (
		debts: TRPCMutationInput<"debts.addGroup">["debts"],
	) => {
		const previous = mutation.variables;
		const operationId =
			mutation.isError && previous && hashKey(previous.debts) === hashKey(debts)
				? previous.operationId
				: await getRandomUUID();
		mutation.mutate({ operationId, debts });
	};
	return {
		submit,
		mutationPending: mutation.isPending,
		mutationError: mutation.error,
		isSuccess: mutation.isSuccess,
	};
};
