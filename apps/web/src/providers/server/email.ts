import { Resend } from "resend";

import type { UnauthorizedContext } from "~web/handlers/context";
import { env } from "~web/utils/env";

export type Email = {
	address: string;
	subject: string;
	body: string;
};

export type EmailOptions = {
	getActive: () => boolean;
	setActive: (next: boolean) => void;
	mock?: EmailClient;
};

type EmailClient = {
	send: (email: Email) => Promise<void>;
};

let emailClient: EmailClient | undefined = undefined;

export const getEmailClient = (ctx: UnauthorizedContext): EmailClient => {
	if (ctx.emailOptions.mock) {
		return ctx.emailOptions.mock;
	}
	if (emailClient) {
		return emailClient;
	}
	const { MAILER_SENDER, MAILER_TOKEN } = env;
	if (!MAILER_SENDER) {
		throw new Error("Expected to have env.MAILER_SENDER variable!");
	}
	if (!MAILER_TOKEN) {
		throw new Error("Expected to have env.MAILER_TOKEN variable!");
	}

	const resend = new Resend(MAILER_TOKEN);
	emailClient = {
		send: async (email: Email) => {
			const { error } = await resend.emails.send({
				from: MAILER_SENDER,
				to: email.address,
				subject: email.subject,
				html: email.body,
			});
			if (error) {
				throw new Error(`Resend failed to send the email (${error.name}).`, {
					cause: error,
				});
			}
		},
	};
	return emailClient;
};
