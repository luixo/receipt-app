import type { AnyFieldApi } from "@tanstack/react-form";

import { useReceiptContext } from "./context";

export const useItemFieldBlur = (disabled: boolean) => {
	const { registerPendingEdit } = useReceiptContext();
	return (field: AnyFieldApi) => {
		field.handleBlur();
		if (disabled || field.state.meta.isDefaultValue) {
			return;
		}
		// Clicking Sync blurs the field before form validation starts the mutation.
		const finish = registerPendingEdit?.();
		void field.form.handleSubmit().finally(finish);
	};
};

export const useIsOwner = () => {
	const { selfPeerId, ownerPeerId } = useReceiptContext();
	return selfPeerId === ownerPeerId;
};

export const useCanEdit = () => {
	const { participants, selfPeerId } = useReceiptContext();
	return (
		useIsOwner() ||
		participants.some(
			({ peerId, role }) => peerId === selfPeerId && role === "editor",
		)
	);
};
