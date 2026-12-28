import { mergeTests } from "@playwright/test";

import { test as receiptTest } from "~app/features/receipt/__tests__/utils";
import { fixedTime } from "~tests/frontend/consts";
import { onlyOn } from "~tests/frontend/tags";

import { test as peerAvatarFixture } from "./peer-avatar.utils";

const test = mergeTests(receiptTest, peerAvatarFixture);

test(
	"Generated avatar (no connected  user)",
	onlyOn.biggest,
	async ({
		faker,
		mockReceipt,
		openReceipt,
		expectScreenshotWithSchemes,
		peerAvatar,
	}) => {
		const peerId = faker.string.uuid();
		const { receipt } = await mockReceipt({
			generatePeers: () => [
				{
					id: peerId,
					name: faker.person.fullName(),
					publicName: undefined,
					connectedUser: undefined,
				},
			],
			generateReceiptItems: () => [],
			generateReceiptPayers: () => [
				{
					peerId,
					part: 1,
					createdAt: fixedTime,
				},
			],
		});
		await openReceipt(receipt);
		await expectScreenshotWithSchemes("generated", {
			locator: peerAvatar.last(),
		});
	},
);

test(
	"Connected  user image",
	onlyOn.biggest,
	async ({
		faker,
		mockReceipt,
		openReceipt,
		expectScreenshotWithSchemes,
		peerAvatar,
		mockAvatar,
		page,
	}) => {
		const peer = {
			id: faker.string.uuid(),
			name: faker.person.fullName(),
			publicName: undefined,
			connectedUser: {
				id: faker.string.uuid(),
				email: faker.internet.email(),
				avatarUrl: mockAvatar,
			},
		};
		const { receipt } = await mockReceipt({
			generatePeers: () => [peer],
			generateReceiptItems: () => [],
			generateReceiptPayers: () => [
				{
					peerId: peer.id,
					part: 1,
					createdAt: fixedTime,
				},
			],
		});
		await openReceipt(receipt);
		await expectScreenshotWithSchemes("connected- user", {
			locator: peerAvatar.filter({
				has: page.getByRole("img", {
					name: peer.connectedUser.email,
					exact: true,
				}),
			}),
		});
	},
);
