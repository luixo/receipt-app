import assert from "node:assert";

import { expect } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

import { test } from "./utils";

test(
	"Role control normal, open and owner-row disabled",
	onlyOn.biggest,
	async ({
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRow,
		participantRows,
		participantRole,
		page,
		modal,
		expectScreenshotWithSchemes,
	}) => {
		const { receipt, peers: receiptPeers } = await mockReceipt();
		const [peer] = receiptPeers;
		assert.ok(peer);
		await openReceipt(receipt);
		await openParticipantsPicker();
		await participantRow(peer.name).getByTestId("user-avatar").click();
		const role = participantRole(peer.name);
		await expect(role).toBeEnabled();
		await expectScreenshotWithSchemes("role", {
			locator: role,
			pixelsPreset: "surface",
		});
		await role.click();
		await expectScreenshotWithSchemes("role-open", {
			locator: [
				role,
				modal().last().getByRole("listbox", { includeHidden: true }),
			],
			pixelsPreset: "surface",
		});
		await page.keyboard.press("Escape");
		const owner = participantRows.first();
		await owner.getByTestId("user-avatar").click();
		const disabledRole = owner.getByRole("button", { name: "Pick role" });
		await expect(disabledRole).toHaveAttribute("data-disabled", "true");
		await expectScreenshotWithSchemes("owner-role-disabled", {
			locator: disabledRole,
			pixelsPreset: "surface",
		});
	},
);
