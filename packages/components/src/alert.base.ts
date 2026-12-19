export type Props = {
	status?: "default" | "accent" | "success" | "warning" | "danger";
	title: string;
	description: string;
	children?: React.JSX.Element | null;
	className?: string;
	testID?: string;
};
