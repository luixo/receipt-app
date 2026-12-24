import type { AppJSONConfig } from "expo/config";
import fs from "node:fs";

// oxlint-disable-next-line node/no-sync
const version = fs.readFileSync(new URL(".version", import.meta.url), "utf8");
// oxlint-disable-next-line node/no-sync
const boringAvatarsLicense = fs.readFileSync(
	new URL("../web/public/boring-avatars-license.txt", import.meta.url),
	"utf8",
);

const fonts = [
	"100Thin",
	"200ExtraLight",
	"300Light",
	"400Regular",
	"500Medium",
	"600SemiBold",
	"700Bold",
	"800ExtraBold",
	"900Black",
];

const config: AppJSONConfig = {
	expo: {
		name: "Checkalka",
		slug: "checkalka-app",
		version: version.trim(),
		extra: { licenses: { "boring-avatars": boringAvatarsLicense } },
		scheme: "me.luixo.receipt",
		platforms: ["ios", "android"],
		icon: "assets/app-icon.png",
		ios: {
			bundleIdentifier: "me.luixo.receipt",
			buildNumber: "4",
		},
		android: {
			package: "me.luixo.receipt",
		},
		plugins: [
			"expo-localization",
			"expo-router",
			[
				"expo-font",
				{
					fonts: fonts.map(
						(font) =>
							`../../node_modules/@expo-google-fonts/inter/${font}/Inter_${font}.ttf`,
					),
				},
			],
			[
				"expo-splash-screen",
				{
					backgroundColor: "#ffffff",
					image: "./assets/app-icon.png",
					dark: {
						image: "./assets/app-icon.png",
						backgroundColor: "#000000",
					},
					imageWidth: 200,
				},
			],
			"@react-native-vector-icons/lucide",
		],
		userInterfaceStyle: "automatic",
		experiments: {
			reactCompiler: true,
		},
	},
};
export default config;
