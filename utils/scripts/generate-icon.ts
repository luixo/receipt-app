import sharp from "sharp";

await sharp("../../apps/web/public/favicon.svg")
	.removeAlpha()
	.png()
	.toFile("../../apps/mobile/assets/app-icon.png");
