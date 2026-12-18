import React from "react";
import { useColorScheme } from "react-native";

import { useColorModes } from "~app/hooks/use-color-modes";
import type { ColorMode } from "~app/utils/store/color-modes";

export const ThemeProvider: React.FC<
	React.PropsWithChildren<{
		applyColorMode: (colorMode: ColorMode) => void;
	}>
> = ({ children, applyColorMode }) => {
	const colorScheme = useColorScheme();
	const {
		selected: [selectedColorMode],
		system: [systemColorMode, setSystemColorMode],
	} = useColorModes();
	const colorMode = selectedColorMode || systemColorMode;
	const onColorModeChange = React.useEffectEvent(applyColorMode);
	React.useEffect(() => onColorModeChange(colorMode), [colorMode]);
	React.useEffect(() => {
		if (colorScheme === "unspecified") {
			return;
		}
		void setSystemColorMode(colorScheme);
	}, [colorScheme, setSystemColorMode]);
	return <>{children}</>;
};
