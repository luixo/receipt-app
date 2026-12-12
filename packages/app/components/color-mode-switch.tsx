import { useColorModes } from "~app/hooks/use-color-modes";
import { Button } from "~components/button";
import { Icon } from "~components/icons";

export const ColorModeSwitch: React.FC<{
	className?: string;
}> = ({ className }) => {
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
			testID="color-mode-button"
			isIconOnly
			variant="bordered"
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
			<Icon
				name={colorMode === "light" ? "moon" : "sun"}
				className="text-foreground"
			/>
		</Button>
	);
};
