import { onlyOn } from "~tests/frontend/tags";
import {
	generateConfirmEmailEmail,
	generateResetPasswordEmail,
} from "~web/email/utils";

import { test } from "./utils";

const mockContext = {
	baseUrl: "http://receipt-test.app",
	reqHeaders: new Headers(),
};

test.describe("Emails", onlyOn.middle, () => {
	test("Confirm email", async ({ expectBodyScreenshot }) => {
		const { body } = await generateConfirmEmailEmail("token", mockContext);
		await expectBodyScreenshot(body, "confirm-email");
	});

	test("Reset password email", async ({ expectBodyScreenshot }) => {
		const { body } = await generateResetPasswordEmail("token", mockContext);
		await expectBodyScreenshot(body, "reset-password");
	});
});
