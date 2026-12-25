import React from "react";

import {
	Toast,
	ToastProvider as ToastProviderRaw,
	useToast,
} from "heroui-native/toast";

import { Icon } from "~components/icons";
import type { IconName } from "~components/icons";
import type { AddProps, ToastProviderProps } from "~components/toast";
import { View } from "~components/view";

let toastManager: ReturnType<typeof useToast> | undefined = undefined;
export const ToastProvider: React.FC<ToastProviderProps> = ({ children }) => {
	const localToastManager = useToast();
	React.useEffect(() => {
		toastManager = localToastManager;
	}, [localToastManager]);
	return (
		<ToastProviderRaw
			defaultProps={{
				animation: import.meta.env.MODE === "test" ? "disable-all" : undefined,
			}}
		>
			{children}
		</ToastProviderRaw>
	);
};

export const closeAllToasts = () => {
	if (!toastManager) {
		return;
	}
	toastManager.toast.hide("all");
};
export const closeToastById = (id: string) => {
	if (!toastManager) {
		return;
	}
	toastManager.toast.hide(id);
};
export const getToastsAmount = () => {
	if (!toastManager) {
		return;
	}
	// This is wrong
	return toastManager.isToastVisible ? 1 : 0;
};

const icons: Record<NonNullable<AddProps["color"]>, IconName> = {
	default: "info",
	success: "check",
	warning: "warning",
	danger: "warning",
};

const iconClasses = {
	default: "size-icon-md text-overlay-foreground",
	success: "size-icon-md text-success",
	warning: "size-icon-md text-warning",
	danger: "size-icon-md text-danger",
};

export const addToast = ({
	title,
	description,
	timeout,
	color = "default",
}: AddProps) => {
	if (!toastManager) {
		return;
	}
	return toastManager.toast.show({
		duration: timeout,
		component: (props) => {
			const close = () => props.hide(props.id);
			return (
				<Toast
					variant={color}
					placement="top"
					className="flex-row items-center gap-md bg-overlay"
					{...props}
				>
					<Icon name={icons[color]} className={iconClasses[color]} />
					<View className="flex-1">
						<Toast.Title className="text-overlay-foreground">
							{title}
						</Toast.Title>
						<Toast.Description className="text-overlay-foreground">
							{description}
						</Toast.Description>
					</View>
					<View className="p-inset-md" onPress={close}>
						<Icon
							name="close"
							className="size-icon-md text-overlay-foreground"
						/>
					</View>
				</Toast>
			);
		},
	});
};
