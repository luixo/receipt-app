export type Props = {
	isOpen: boolean;
	onClose: () => void;
	heading: string;
	label?: string;
	children?: React.ReactNode;
	footer?: React.JSX.Element | null;
	testID?: string;
};
