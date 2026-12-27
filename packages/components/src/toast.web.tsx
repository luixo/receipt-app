import { Toast, toast } from "@heroui/react";

import { Text } from "~components/text";

export type ToastProviderProps = React.PropsWithChildren;

export const ToastProvider: React.FC<ToastProviderProps> = ({ children }) => (
	<>
		<Toast.Provider data-testid="toast-region" />
		{children}
	</>
);

export const closeAllToasts = () => toast.clear();
export const closeToastById = (id: string) => toast.close(id);
export const getToastsAmount = () =>
	document.querySelectorAll(
		'[data-testid="toast-region"] [role="alertdialog"]:not([data-hidden="true"]):not([data-exiting="true"])',
	).length;

export type AddProps = {
	title: string;
	description?: string;
	timeout?: number;
	color?: "default" | "success" | "warning" | "danger";
};

export const addToast = ({
	title,
	description,
	timeout,
	color = "default",
}: AddProps) =>
	toast(title, {
		description: description ? (
			<Text variant="body-sm" testID="toast-description">
				{description}
			</Text>
		) : undefined,
		timeout: timeout === Infinity ? 0 : timeout,
		variant: color,
	});
