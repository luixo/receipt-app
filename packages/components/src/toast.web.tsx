import { Toast, toast } from "@heroui/react";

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
			<span data-testid="toast-description">{description}</span>
		) : undefined,
		timeout: timeout === Infinity ? 0 : timeout,
		variant: color,
	});
