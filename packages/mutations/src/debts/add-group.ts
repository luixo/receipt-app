import type { UseContextedMutationOptions } from "../context";

export const options: UseContextedMutationOptions<"debts.addGroup"> = {
	mutationKey: "debts.addGroup",
	// Re-read authoritative totals so a retry cannot apply the same delta twice.
	onSuccess:
		({ queryClient, trpc }) =>
		() =>
			queryClient.invalidateQueries(trpc.debts.pathFilter()),
	mutateToastOptions:
		({ t }) =>
		(inputs) => ({
			text: t("toasts.addDebt.mutate", {
				ns: "debts",
				debtsAmount: inputs.flatMap((input) => input.debts).length,
			}),
		}),
	successToastOptions:
		({ t }) =>
		(_, inputs) => ({
			text: t("toasts.addDebt.success", {
				ns: "debts",
				debtsAmount: inputs.flatMap((input) => input.debts).length,
			}),
		}),
	errorToastOptions:
		({ t }) =>
		(errors, inputs) => ({
			text: t("toasts.addDebt.error", {
				ns: "debts",
				debtsAmount: inputs.flatMap((input) => input.debts).length,
				errors,
			}),
		}),
};
