export type Props = {
	heading: string;
	label?: string;
	children?: React.ReactNode;
	footer?: React.JSX.Element | null;
	testID?: string;
} & (
	| { isOpen: boolean; onClose: () => void }
	| { isOpen?: undefined; onClose?: undefined }
);
