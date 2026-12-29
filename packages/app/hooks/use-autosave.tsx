import React from "react";

import type { AnyFormApi } from "@tanstack/react-form";
import { useStore } from "@tanstack/react-form";
import { useDebouncer } from "@tanstack/react-pacer";

import { Icon } from "~components/icons";
import { Spinner } from "~components/spinner";
import { cn } from "~components/utils";

export const useAutosave = ({
	isUpdatePending,
	submitDebounceMs = 2000,
}: {
	isUpdatePending: boolean;
	submitDebounceMs?: number;
}) => {
	const [eagerToSubmit, setEagerToSubmit] = React.useState(false);
	const [justSaved, setJustSaved] = React.useState(false);
	const onSuccess = React.useCallback(() => {
		setJustSaved(true);
		setTimeout(() => setJustSaved(false), 2000);
	}, []);
	const {
		maybeExecute,
		cancel,
		state: isDebouncing,
	} = useDebouncer(
		() => setEagerToSubmit(true),
		{ wait: submitDebounceMs },
		(state) => state.isPending,
	);
	const onSubmitImmediate = React.useCallback(() => {
		cancel();
		setEagerToSubmit(true);
	}, [cancel]);
	const updateElement = React.useMemo(
		() =>
			isUpdatePending ? (
				<Spinner size="sm" />
			) : (
				<Icon
					name="check"
					className={cn(
						"size-icon-xs text-success transition-opacity duration-500",
						justSaved ? "opacity-100" : "opacity-0",
					)}
				/>
			),
		[isUpdatePending, justSaved],
	);
	return {
		onSuccess,
		onSubmit: maybeExecute,
		onSubmitImmediate,
		updateElement,
		submission: { eagerToSubmit, setEagerToSubmit, isDebouncing },
	};
};

export const useAutosaveEffect = (
	form: AnyFormApi,
	{
		eagerToSubmit,
		setEagerToSubmit,
		isDebouncing,
	}: ReturnType<typeof useAutosave>["submission"],
	registerPendingEdit?: () => () => void,
) => {
	const isSubmitting = useStore(form.store, (state) => state.isSubmitting);
	const isPending = isDebouncing || eagerToSubmit || isSubmitting;
	React.useEffect(() => {
		if (isPending) {
			return registerPendingEdit?.();
		}
	}, [isPending, registerPendingEdit]);
	React.useEffect(() => {
		if (!eagerToSubmit || isSubmitting) {
			return;
		}
		setEagerToSubmit(false);
		void form.handleSubmit();
	}, [eagerToSubmit, form, isSubmitting, setEagerToSubmit]);
};
