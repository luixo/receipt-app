import type React from "react";

import { useBooleanState } from "~app/hooks/use-boolean-state";
import { Button } from "~components/button";
import { Icon } from "~components/icons";
import type { FieldError, MutationsProp } from "~components/utils";
import { getErrorState, getMutationLoading } from "~components/utils";
import type { ViewReactNode } from "~components/view";
import { View } from "~components/view";

export type InputHandler = {
	focus: () => void;
	blur: () => void;
};

export type Props = {
	value?: string;
	onValueChange?: (value: string) => void;
	className?: string;
	placeholder?: string;
	color?:
		| "default"
		| "primary"
		| "secondary"
		| "success"
		| "warning"
		| "danger";
	isDisabled?: boolean;
	isReadOnly?: boolean;
	isRequired?: boolean;
	isInvalid?: boolean;
	defaultValue?: string;
	isClearable?: boolean;
	name?: string;
	size?: "sm" | "md" | "lg";
	autoFocus?: boolean;
	"aria-label"?: string;
	autoCapitalize?: "none" | "sentences" | "words" | "characters";
	onBlur?: () => void;
	onFocus?: () => void;
	onPress?: () => void;
	onKeyPress?: (key: string) => void;
	errorMessage?: string;
	ref?: React.RefObject<InputHandler>;
	label?: string;
	description?: string;
	startContent?: ViewReactNode;
	endContent?: ViewReactNode;
	fieldError?: FieldError;
	mutation?: MutationsProp;
	multiline?: boolean;
	type?: React.ComponentProps<"input">["type"];
	autoComplete?: "email" | "name" | "new-password" | "username";
	continuousMutations?: boolean;
	labelPosition?: "above" | "inside" | "inline";
	variant?: "primary" | "secondary";
	inputClassName?: string;
	testID?: string;
};

const labelPlacements = {
	above: "outside",
	inside: "inside",
	inline: "outside-left",
} as const;

const fieldVariants = { primary: "flat", secondary: "bordered" } as const;

export const getFieldAppearance = (
	labelPosition: Props["labelPosition"],
	variant: Props["variant"],
) => ({
	labelPlacement:
		labelPosition === undefined ? undefined : labelPlacements[labelPosition],
	variant: variant === undefined ? undefined : fieldVariants[variant],
});

export const usePasswordVisibility = ({
	type,
	endContent,
}: {
	type?: React.ComponentProps<"input">["type"];
	endContent?: ViewReactNode;
}) => {
	const [visible, { switchValue: switchVisible }] = useBooleanState();
	return {
		endContent: (
			<View className="flex-row gap-2">
				{endContent}
				{type === "password" ? (
					<Button variant="tertiary" isIconOnly onPress={switchVisible}>
						<Icon name={visible ? "eye-off" : "eye"} className="size-6" />
					</Button>
				) : null}
			</View>
		),
		type: type === "password" && visible ? undefined : type,
	};
};

export const useMutationErrors = ({
	isDisabled,
	color,
	mutation,
	fieldError,
	description,
	continuousMutations,
}: Pick<
	Props,
	| "isDisabled"
	| "color"
	| "mutation"
	| "fieldError"
	| "description"
	| "continuousMutations"
>) => {
	const isMutationLoading = getMutationLoading(mutation);
	const { isWarning, isError, errors } = getErrorState({
		mutation,
		fieldError,
	});
	return {
		isDisabled: continuousMutations ? false : isMutationLoading || isDisabled,
		color: isWarning ? "warning" : isError ? "danger" : color,
		description: errors.join("\n") || description,
	};
};

export const emptyInputHandler: InputHandler = {
	focus: () => {
		/* empty */
	},
	blur: () => {
		/* empty */
	},
};
