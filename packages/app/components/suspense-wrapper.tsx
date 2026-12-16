import React from "react";

import {
	QueryErrorResetBoundary,
	useQueryErrorResetBoundary,
} from "@tanstack/react-query";
import type {
	ErrorComponentProps,
	ErrorRouteComponent,
} from "@tanstack/react-router";
import { CatchBoundary } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { ErrorMessage } from "~app/components/error-message";
import { LinksContext } from "~app/contexts/links-context";

export const ErrorComponent: ErrorRouteComponent = ({
	error,
	info,
	reset: resetBoundary,
}) => {
	const { t } = useTranslation("default");
	const { reset: resetQuery } = useQueryErrorResetBoundary();
	React.useEffect(() => {
		resetQuery();
	}, [resetQuery]);
	return (
		<ErrorMessage
			message={error instanceof Error ? error.message : String(error)}
			stack={info?.componentStack}
			button={{
				text: t("components.errorMessage.refetch"),
				onPress: resetBoundary,
			}}
		/>
	);
};

const SuspenseWrapper: React.FC<
	React.PropsWithChildren<{
		fallback: React.ReactNode;
		errorComponent?: (props: ErrorComponentProps) => React.ReactNode;
	}>
> = ({ children, fallback, errorComponent }) => {
	const { captureError } = React.use(LinksContext);
	return (
		<React.Suspense fallback={fallback}>
			<QueryErrorResetBoundary>
				<CatchBoundary
					getResetKey={() => "static"}
					onCatch={(error) => {
						captureError(
							error instanceof Error ? error : new Error(String(error)),
						);
						// oxlint-disable-next-line no-console
						console.error(error);
					}}
					errorComponent={errorComponent || ErrorComponent}
				>
					{children}
				</CatchBoundary>
			</QueryErrorResetBoundary>
		</React.Suspense>
	);
};

export const suspendedFallback =
	<P extends object = Record<string, never>>(
		Component: React.ComponentType<P>,
		Fallback: React.ReactNode | React.FC<P>,
		errorComponent?: (props: ErrorComponentProps) => React.ReactNode,
	): React.FC<P> =>
	(props) => (
		<SuspenseWrapper
			fallback={
				typeof Fallback === "function" ? <Fallback {...props} /> : Fallback
			}
			errorComponent={errorComponent}
		>
			<Component {...props} />
		</SuspenseWrapper>
	);
