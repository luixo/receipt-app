import type { Locator } from "@playwright/test";

import { test as base } from "~app/features/receipt/__tests__/utils";

type Fixtures = {
	participantsPicker: Locator;
	participantsPreview: Locator;
	populatedParticipantsPreview: Locator;
	participantRows: Locator;
	participantRow: (name: string) => Locator;
	participantRole: (name: string) => Locator;
	participantRoleOptions: Locator;
	participantPayerPart: (name: string) => Locator;
	participantSuggestion: Locator;
	participantOption: (email: string) => Locator;
	openParticipantsPicker: () => Promise<void>;
};

export const test = base.extend<Fixtures>({
	participantsPicker: ({ page }, use) =>
		use(page.getByTestId("participants-picker")),
	participantsPreview: ({ page }, use) =>
		use(page.getByRole("button", { name: "Add participants" })),
	populatedParticipantsPreview: ({ page }, use) =>
		use(page.getByTestId("participants-preview")),
	participantRows: ({ participantsPicker }, use) =>
		use(participantsPicker.getByTestId("participant-row")),
	participantRow: ({ participantRows }, use) =>
		use((name) => participantRows.filter({ hasText: name })),
	participantRole: ({ participantRow }, use) =>
		use((name) =>
			participantRow(name).getByRole("button", { name: "Pick role" }),
		),
	participantRoleOptions: ({ page }, use) =>
		use(page.locator('[role="listbox"]').filter({ visible: true })),
	participantPayerPart: ({ participantRow }, use) =>
		use((name) =>
			participantRow(name).getByRole("textbox", { name: "Item payer part" }),
		),
	participantSuggestion: ({ participantsPicker }, use) =>
		use(participantsPicker.getByTestId("peers-suggest")),
	participantOption: ({ page }, use) =>
		use((email) =>
			page.getByRole("option", { includeHidden: true }).filter({
				visible: true,
				has: page.getByText(email, { exact: true }),
			}),
		),
	openParticipantsPicker: (
		{ participantsPreview, populatedParticipantsPreview },
		use,
	) =>
		use(async () => {
			const isPreviewVisible = await participantsPreview.isVisible();
			const preview = isPreviewVisible
				? participantsPreview
				: populatedParticipantsPreview;
			await preview.click();
		}),
});
