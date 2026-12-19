import { mergeTests } from "@playwright/test";
import assert from "node:assert";

import { test as peerAvatarFixture } from "~app/components/app/__tests__/peer-avatar.utils";
import { test as peerFixture } from "~app/components/app/__tests__/peer.utils";
import { test as peersFixture } from "~app/features/peers/__tests__/utils";
import { onlyOn } from "~tests/frontend/tags";

const test = mergeTests(peersFixture, peerFixture, peerAvatarFixture);

test(
	"No connected  user",
	onlyOn.biggest,
	async ({
		faker,
		mockBase,
		page,
		awaitCacheKey,
		peer,
		expectScreenshotWithSchemes,
		peerAvatar,
	}) => {
		const {
			peers: [firstPeer],
		} = await mockBase({
			generatePeers: () => [
				{
					id: faker.string.uuid(),
					name: faker.person.fullName(),
					publicName: undefined,
					connectedUser: undefined,
				},
			],
		});
		assert.ok(firstPeer);
		await page.navigate({ to: "/peers" });
		await awaitCacheKey("peers.getPaged");
		await expectScreenshotWithSchemes("no- user", {
			locator: peer.filter({ hasText: firstPeer.name }),
			mask: [peerAvatar],
			shift: [40, 0],
		});
	},
);

test(
	"Connected  user",
	onlyOn.biggest,
	async ({
		page,
		awaitCacheKey,
		faker,
		mockBase,
		peer,
		peerAvatar,
		expectScreenshotWithSchemes,
	}) => {
		const {
			peers: [firstPeer],
		} = await mockBase({
			generatePeers: () => [
				{
					id: faker.string.uuid(),
					name: faker.person.fullName(),
					publicName: undefined,
					connectedUser: {
						id: faker.string.uuid(),
						email: faker.internet.email(),
						avatarUrl: undefined,
					},
				},
			],
		});
		assert.ok(firstPeer);
		await page.navigate({ to: "/peers" });
		await awaitCacheKey("peers.getPaged");
		await expectScreenshotWithSchemes("connected- user", {
			locator: peer.filter({ hasText: firstPeer.name }),
			mask: [peerAvatar],
			shift: [40, 0],
		});
	},
);

test(
	"Loading skeleton",
	onlyOn.biggest,
	async ({
		api,
		page,
		awaitCacheKey,
		mockBase,
		peerSkeleton,
		expectScreenshotWithSchemes,
		faker,
	}) => {
		const {
			peers: [firstPeer],
		} = await mockBase({
			generatePeers: () => [
				{
					id: faker.string.uuid(),
					name: faker.person.fullName(),
					publicName: undefined,
					connectedUser: undefined,
				},
			],
		});
		assert.ok(firstPeer);
		const peersGetPause = api.createPause();
		api.mockFirst("peers.get", async ({ next }) => {
			await peersGetPause.promise;
			return next();
		});
		await page.navigate({ to: "/peers" });
		await awaitCacheKey("peers.getPaged");
		await expectScreenshotWithSchemes("skeleton", { locator: peerSkeleton });
		peersGetPause.resolve();
	},
);
