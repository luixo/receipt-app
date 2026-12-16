import { assert, inject, onTestFinished } from "vitest";

import type { Email, EmailOptions } from "~web/providers/server/email";
import { sendMailpitEmail } from "~web/providers/server/email";

const startMailpit = async () => {
	const { GenericContainer, Wait } = await import("testcontainers");
	const port = 8025;
	const container = await new GenericContainer(inject("mailpitImage"))
		.withExposedPorts(port)
		.withWaitStrategy(Wait.forHttp("/readyz", port))
		.start();
	onTestFinished(async () => {
		await container.stop();
	});
	return `http://${container.getHost()}:${container.getMappedPort(port)}`;
};

export type EmailOptionsMock = EmailOptions & {
	setBroken: (next: boolean) => void;
	mock: NonNullable<EmailOptions["mock"]> & {
		getMessages: () => Email[];
	};
};
export const getEmailOptions = (): EmailOptionsMock => {
	let innerBroken = false;
	let innerActive = true;
	let mailpitUrl: Promise<string> | undefined = undefined;
	const messages: Email[] = [];
	return {
		setBroken: (next) => {
			innerBroken = next;
		},
		setActive: (next) => {
			innerActive = next;
		},
		getActive: () => innerActive,
		mock: {
			send: async (email) => {
				if (innerBroken) {
					throw new Error("Test context broke email service error");
				}
				mailpitUrl ??= startMailpit();
				const { mailpit, id } = await sendMailpitEmail(await mailpitUrl, email);
				const { To, Subject, HTML } = await mailpit.getMessageSummary(id);
				const [recipient] = To;
				assert(recipient);
				messages.push({
					address: recipient.Address,
					subject: Subject,
					body: HTML,
				});
			},
			getMessages: () => messages,
		},
	};
};
