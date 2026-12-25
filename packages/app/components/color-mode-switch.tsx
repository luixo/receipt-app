import { useColorModes } from "~app/hooks/use-color-modes";
import { Button } from "~components/button";
import { Icon } from "~components/icons";

export const ColorModeSwitch: React.FC<{
	className?: string;
	testID?: string;
	label?: string;
}> = ({ className, testID = "color-mode-button", label }) => {
	const {
		system: [systemColorMode],
		selected: [
			selectedColorMode,
			setSelectedColorMode,
			removeSelectedColorMode,
		],
	} = useColorModes();
	const colorMode = selectedColorMode ?? systemColorMode;
	return (
		<Button
			testID={testID}
			aria-label={label}
			isIconOnly
			variant="outline"
			onPress={() => {
				if (!selectedColorMode || selectedColorMode === systemColorMode) {
					void setSelectedColorMode(
						systemColorMode === "dark" ? "light" : "dark",
					);
				} else {
					void removeSelectedColorMode();
				}
			}}
			className={className}
		>
			<Icon name={colorMode === "light" ? "moon" : "sun"} />
		</Button>
	);
};
