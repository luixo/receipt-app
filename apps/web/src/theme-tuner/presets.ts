import type { Preset } from "./tokens";

// Unspecified tokens inherit their parent. Each pair covers light and dark mode.
export const presets = {
	// https://github.com/primer/primitives/tree/main/src/tokens/base/color
	"GitHub Primer": {
		accent: ["#0969da", "#58a6ff"],
		"accent-foreground": ["#ffffff", "#0d1117"],
		background: ["#f6f8fa", "#0d1117"],
		surface: ["#ffffff", "#151b23"],
		"surface-secondary": ["#eff2f5", "#212830"],
		"surface-tertiary": ["#e6eaef", "#262c36"],
		default: ["#eff2f5", "#212830"],
		border: ["#d1d9e0", "#3d444d"],
		foreground: ["#1f2328", "#f0f6fc"],
		muted: ["#59636e", "#9198a1"],
		success: ["#1a7f37", "#3fb950"],
		"success-foreground": ["#ffffff", "#0d1117"],
		warning: ["#eac54f", "#e3b341"],
		"warning-foreground": ["#1f2328", "#0d1117"],
		danger: ["#cf222e", "#ff7b72"],
	},
	// https://catppuccin.com/palette/ — Latte and Mocha
	Catppuccin: {
		accent: ["#8839ef", "#cba6f7"],
		"accent-foreground": ["#ffffff", "#1e1e2e"],
		background: ["#e6e9ef", "#181825"],
		surface: ["#eff1f5", "#1e1e2e"],
		"surface-secondary": ["#dce0e8", "#313244"],
		"surface-tertiary": ["#ccd0da", "#45475a"],
		default: ["#dce0e8", "#313244"],
		border: ["#bcc0cc", "#585b70"],
		foreground: ["#4c4f69", "#cdd6f4"],
		muted: ["#5c5f77", "#a6adc8"],
		success: ["#40a02b", "#a6e3a1"],
		"success-foreground": ["#11111b", "#1e1e2e"],
		warning: ["#df8e1d", "#f9e2af"],
		"warning-foreground": ["#11111b", "#1e1e2e"],
		danger: ["#d20f39", "#f38ba8"],
	},
	// https://www.nordtheme.com/docs/colors-and-palettes
	Nord: {
		accent: ["#5e81ac", "#88c0d0"],
		// Deepen Polar Night for 4.5:1 text contrast on Frost blue and Aurora red.
		"accent-foreground": ["#10131a", "#2e3440"],
		background: ["#e5e9f0", "#2e3440"],
		surface: ["#eceff4", "#3b4252"],
		"surface-secondary": ["#e5e9f0", "#434c5e"],
		"surface-tertiary": ["#d8dee9", "#4c566a"],
		default: ["#d8dee9", "#434c5e"],
		border: ["#81a1c1", "#4c566a"],
		foreground: ["#2e3440", "#eceff4"],
		muted: ["#4c566a", "#d8dee9"],
		success: ["#a3be8c", "#a3be8c"],
		"success-foreground": ["#2e3440", "#2e3440"],
		warning: ["#ebcb8b", "#ebcb8b"],
		"warning-foreground": ["#2e3440", "#2e3440"],
		danger: ["#bf616a", "#bf616a"],
		"danger-foreground": ["#10131a", "#10131a"],
	},
} satisfies Record<string, Preset>;
