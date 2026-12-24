import { expect } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

import { test } from "./utils";

test(
	"Default state",
	onlyOn.mobile,
	async ({ mockBase, openPeerScreen, expectScreenshotWithSchemes }) => {
		const { targetPeer } = await mockBase();
		await openPeerScreen(targetPeer.id);
		await expectScreenshotWithSchemes("default-state");
	},
);

test(
	"Filled state",
	onlyOn.mobile,
	async ({
		api,
		faker,
		mockBase,
		openPeerScreen,
		connectionEmailInput,
		expectScreenshotWithSchemes,
	}) => {
		const { targetPeer } = await mockBase();
		api.mockFirst("peers.get", ({ input, next }) => {
			if (input.id !== targetPeer.id) {
				return next();
			}
			return {
				...targetPeer,
				publicName: "Public nickname",
				connectedUser: {
					id: faker.string.uuid(),
					email: "connected@example.com",
					avatarUrl: undefined,
				},
			};
		});
		await openPeerScreen(targetPeer.id);
		await expect(connectionEmailInput).toHaveValue("connected@example.com");
		await expectScreenshotWithSchemes("filled-state");
	},
);

test(
	"Connection form open",
	onlyOn.biggest,
	async ({
		mockBase,
		openPeerScreen,
		connectButton,
		connectionEmailInput,
		expectScreenshotWithSchemes,
	}) => {
		const { targetPeer } = await mockBase();
		await openPeerScreen(targetPeer.id);
		await connectButton.click();
		await expect(connectionEmailInput).toBeVisible();
		await expectScreenshotWithSchemes("connection-form-open");
	},
);

test(
	"Remove confirmation dialog",
	onlyOn.biggest,
	async ({
		mockBase,
		openPeerScreen,
		removePeerButton,
		removePeerDialog,
		expectScreenshotWithSchemes,
	}) => {
		const { targetPeer } = await mockBase();
		await openPeerScreen(targetPeer.id);
		await removePeerButton.click();
		await expect(removePeerDialog).toBeVisible();
		await expectScreenshotWithSchemes("remove-confirmation-dialog", {
			locator: removePeerDialog,
			pixelsPreset: "surface",
			shift: 8,
		});
	},
);
