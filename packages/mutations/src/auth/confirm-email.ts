import { isPasswordResetRequired } from "~app/utils/auth";

import { update as updateUser } from "../cache/user";
import type { UseContextedMutationOptions } from "../context";

export const options: UseContextedMutationOptions<"auth.confirmEmail"> = {
	mutationKey: "auth.confirmEmail",
	onSuccess: (controllerContext) => () => {
		updateUser(controllerContext, {
			get: (controller) => {
				controller.update((user) => ({ ...user, verified: true }));
			},
		});
		const { queryClient, trpc } = controllerContext;
		// Confirmation signs the user in, so discard any cached anonymous result.
		return queryClient.resetQueries(
			trpc.user.get.queryFilter(undefined, {
				predicate: ({ state }) => state.status !== "success",
			}),
		);
	},
	mutateToastOptions:
		({ t }) =>
		() => ({
			text: t("toasts.confirmEmail.mutate", { ns: "register" }),
		}),
	successToastOptions:
		({ t }) =>
		(result) => ({
			text: t("toasts.confirmEmail.success", {
				ns: "register",
				email: result[0].email,
			}),
		}),
	errorToastOptions:
		({ t }) =>
		(errors) => {
			if (errors.every(isPasswordResetRequired)) {
				return;
			}
			return {
				text: t("toasts.confirmEmail.error", { ns: "register", errors }),
			};
		},
};
