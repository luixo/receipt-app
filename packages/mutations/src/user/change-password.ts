import type { UseContextedMutationOptions } from "../context";

export const options: UseContextedMutationOptions<"user.changePassword"> = {
	mutationKey: "user.changePassword",
	onSuccess:
		({ queryClient, trpc }) =>
		() =>
			queryClient.invalidateQueries(trpc.auth.getBotLink.queryFilter()),
	successToastOptions:
		({ t }) =>
		() => ({
			text: t("toasts.changePassword.success", { ns: "user" }),
		}),
	errorToastOptions:
		({ t }) =>
		(errors) => ({
			text: t("toasts.changePassword.error", { ns: "user", errors }),
		}),
};
