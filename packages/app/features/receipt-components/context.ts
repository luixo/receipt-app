import React from "react";

import type { AnyFormApi } from "@tanstack/react-form";
import { useStore } from "@tanstack/react-form";

import type {
	ReceiptContext as ReceiptContextType,
	useActionHooks,
} from "~app/features/receipt/hooks";

export type ActionsHooksContextType = ReturnType<typeof useActionHooks>;

export const ActionsHooksContext = React.createContext<
	ActionsHooksContextType | undefined
>(undefined);

export const useActionsHooksContext = () => {
	const context = React.use(ActionsHooksContext);
	if (!context) {
		throw new Error("Expected to have receipt actions hooks context!");
	}
	return context;
};

export const ReceiptContext = React.createContext<
	ReceiptContextType | undefined
>(undefined);

export const useReceiptContext = () => {
	const context = React.use(ReceiptContext);
	if (!context) {
		throw new Error("Expected to have receipt context!");
	}
	return context;
};

export const DraftItemValidationContext = React.createContext<
	React.Dispatch<React.SetStateAction<number>> | undefined
>(undefined);

export const useDraftItemValidation = (form: AnyFormApi) => {
	const setInvalidItemFieldCount = React.use(DraftItemValidationContext);
	const isValid = useStore(form.store, (state) => state.isValid);
	React.useLayoutEffect(() => {
		if (!setInvalidItemFieldCount || isValid) {
			return;
		}
		setInvalidItemFieldCount((count) => count + 1);
		return () => setInvalidItemFieldCount((count) => count - 1);
	}, [isValid, setInvalidItemFieldCount]);
};
