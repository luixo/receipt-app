import React from "react";

import { skipToken, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { isFunction } from "remeda";

import type { TRPCMutationInput, TRPCMutationKey } from "~app/trpc";
import { getMutationToaster } from "~app/utils/toasts";
import { useTRPC } from "~app/utils/trpc";
import type {
	InternalContext,
	TRPCMutationOptions,
	UseContextedMutationOptions,
} from "~mutations/context";
import type { ControllerContext } from "~mutations/types";
import type { Exact, MaybeAddElementToArray } from "~utils/types";

const getToastArgs = <OC>(
	internalContext: Pick<InternalContext<OC>, "outerContext">,
) => [internalContext.outerContext] as MaybeAddElementToArray<[], OC>;

const getTrpcArgs = <OC>(
	internalContext: Pick<
		InternalContext<OC>,
		"controllerContext" | "outerContext"
	>,
) =>
	[
		internalContext.controllerContext,
		internalContext.outerContext,
	] as MaybeAddElementToArray<[ControllerContext], OC>;

export const useTrpcMutationOptions = <
	Path extends TRPCMutationKey = TRPCMutationKey,
	OuterContext = undefined,
	LifecycleContext = unknown,
>(
	...[
		{
			mutateToastOptions,
			errorToastOptions,
			successToastOptions,
			onError: onErrorTrpc,
			onMutate: onMutateTrpc,
			onSettled: onSettledTrpc,
			onSuccess: onSuccessTrpc,
			mutationKey,
		},
		options,
	]: MaybeAddElementToArray<
		[UseContextedMutationOptions<Path, OuterContext, LifecycleContext>],
		Exact<OuterContext, undefined> extends never
			? TRPCMutationOptions<Path, LifecycleContext> & {
					context:
						| ((
								input: TRPCMutationInput<Path>,
						  ) => OuterContext | typeof skipToken)
						| OuterContext
						| typeof skipToken;
				}
			: | (TRPCMutationOptions<Path, LifecycleContext> & {
						context?: OuterContext | typeof skipToken;
				  })
				| undefined
	>
): TRPCMutationOptions<
	Path,
	InternalContext<OuterContext, LifecycleContext>
> => {
	const {
		context: outerContextOrFn,
		onError,
		onMutate,
		onSettled,
		onSuccess,
		...rest
	} = options || {};
	const { t } = useTranslation();
	const trpc = useTRPC();
	const queryClient = useQueryClient();
	const mutationToaster = getMutationToaster<
		Path,
		OuterContext,
		LifecycleContext
	>(
		mutationKey,
		{ t },
		mutateToastOptions,
		errorToastOptions,
		successToastOptions,
	);
	return React.useMemo(
		() => ({
			onMutate: async (...args) => {
				const outerContext = isFunction(outerContextOrFn)
					? outerContextOrFn(args[0])
					: outerContextOrFn;
				if (outerContext === skipToken) {
					throw new Error(
						`Expected to have context in "${mutationKey}" mutation, got skipToken`,
					);
				}
				const partialInternalContext: Pick<
					InternalContext<OuterContext, LifecycleContext>,
					"controllerContext" | "outerContext"
				> = {
					controllerContext: { queryClient, trpc },
					// We're sure outerContext exists here (if needed)
					// oxlint-disable-next-line typescript/no-non-null-assertion
					outerContext: outerContext!,
				};
				const toastObject = await mutationToaster.mutateToast({
					toastArgs: getToastArgs(partialInternalContext),
					mutateArgs: args,
				});
				await onMutate?.(...args);
				const lifecycleContextWithUpdateFns = await onMutateTrpc?.(
					...getTrpcArgs(partialInternalContext),
				)(...args);
				return {
					...partialInternalContext,
					...lifecycleContextWithUpdateFns,
					toastObject,
				};
			},
			onError: (error, vars, internalContext, mutationContext) => {
				if (!internalContext) {
					return onError?.(error, vars, undefined, mutationContext);
				}
				const {
					toastObject,
					context: lifecycleContext,
					revertFn,
				} = internalContext;
				void mutationToaster.errorToast({
					toastArgs: getToastArgs(internalContext),
					errorArgs: [error, vars, lifecycleContext, mutationContext],
					toastObject,
				});
				onError?.(error, vars, lifecycleContext, mutationContext);
				revertFn?.();
				return onErrorTrpc?.(...getTrpcArgs(internalContext))(
					error,
					vars,
					lifecycleContext,
					mutationContext,
				);
			},
			onSuccess: (result, vars, internalContext, mutationContext) => {
				const {
					toastObject,
					context: lifecycleContext,
					finalizeFn,
				} = internalContext;
				// We're sure `lifecycleContext` exists here
				// oxlint-disable-next-line typescript/no-non-null-assertion
				const sureLifecycleContext = lifecycleContext!;
				void mutationToaster.successToast({
					toastArgs: getToastArgs(internalContext),
					successArgs: [result, vars, sureLifecycleContext, mutationContext],
					toastObject,
				});
				finalizeFn?.();
				const trpcResult = onSuccessTrpc?.(...getTrpcArgs(internalContext))(
					result,
					vars,
					sureLifecycleContext,
					mutationContext,
				);
				onSuccess?.(result, vars, sureLifecycleContext, mutationContext);
				return trpcResult;
			},
			onSettled: (result, error, vars, internalContext, mutationContext) => {
				const lifecycleContext = internalContext?.context;
				onSettled?.(result, error, vars, lifecycleContext, mutationContext);
				if (!internalContext) {
					return;
				}
				return onSettledTrpc?.(...getTrpcArgs(internalContext))(
					result,
					error,
					vars,
					lifecycleContext,
					mutationContext,
				);
			},
			...rest,
		}),
		[
			trpc,
			queryClient,
			outerContextOrFn,
			onMutate,
			onError,
			onSettled,
			onSuccess,
			onMutateTrpc,
			onErrorTrpc,
			onSettledTrpc,
			onSuccessTrpc,
			mutationToaster,
			mutationKey,
			rest,
		],
	);
};
