import type { UseContextedMutationOptions } from "../context";

export const options: UseContextedMutationOptions<"auth.linkBot"> = {
	mutationKey: "auth.linkBot",
	onSuccess:
		({ queryClient, trpc }) =>
		() =>
			queryClient.invalidateQueries({
				...trpc.auth.getBotLink.queryFilter(),
				refetchType: "none",
			}),
	mutateToastOptions:
		({ t }) =>
		() => ({
			text: t("toasts.linkBot.mutate", { ns: "bot" }),
		}),
	successToastOptions:
		({ t }) =>
		() => ({
			text: t("toasts.linkBot.success", { ns: "bot" }),
		}),
	errorToastOptions:
		({ t }) =>
		(errors) => ({
			text: t("toasts.linkBot.error", { ns: "bot", errors }),
		}),
};
