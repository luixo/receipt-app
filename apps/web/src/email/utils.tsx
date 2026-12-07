import React from "react";

import { getBackendServer } from "@oxiul/i18n/server";
import { render } from "@react-email/components";
import type { ParseKeys } from "i18next";

import { BaseUrlContext } from "~web/email/components";
import type { UnauthorizedContext } from "~web/handlers/context";
import {
	createWebI18nContext,
	getLocalePath,
	getLocalePrefix,
} from "~web/utils/i18n";

import { ConfirmEmailEmail } from "./confirm-email-email";
import { ResetPasswordEmail } from "./reset-password-email";

const generateEmail = async (
	element: React.ReactElement,
	titlePath: ParseKeys<"email">,
	{ reqHeaders, baseUrl }: Pick<UnauthorizedContext, "reqHeaders" | "baseUrl">,
) => {
	const i18nContext = createWebI18nContext(
		reqHeaders,
		getBackendServer(getLocalePrefix(), getLocalePath),
	);
	await i18nContext.loadNamespaces("email");
	return {
		subject: i18nContext.getNamespacedTranslation("email")(titlePath),
		body: await render(
			<i18nContext.Provider>
				<BaseUrlContext value={baseUrl}>{element}</BaseUrlContext>
			</i18nContext.Provider>,
			{ pretty: true },
		),
	};
};

export const generateResetPasswordEmail = async (
	token: string,
	ctx: Parameters<typeof generateEmail>[2],
) =>
	generateEmail(
		<ResetPasswordEmail token={token} />,
		"subjects.resetPassword",
		ctx,
	);

export const generateConfirmEmailEmail = async (
	token: string,
	ctx: Parameters<typeof generateEmail>[2],
) =>
	generateEmail(
		<ConfirmEmailEmail token={token} />,
		"subjects.confirmEmail",
		ctx,
	);
