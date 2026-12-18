import React from "react";

import { useSuspenseQuery } from "@tanstack/react-query";

import { PageWrapper } from "~app/components/page-wrapper";
import { suspendedFallback } from "~app/components/suspense-wrapper";
import { HomeScreen } from "~app/features/home/home-screen";
import { useNavigate } from "~app/hooks/navigation";
import { useTRPC } from "~app/utils/trpc";
import { Spinner } from "~components/spinner";

const RedirectPage: React.FC = suspendedFallback(
	() => {
		const trpc = useTRPC();
		useSuspenseQuery(trpc.user.get.queryOptions());
		return <HomeScreen />;
	},
	<Spinner size="lg" />,
	() => {
		const navigate = useNavigate();
		React.useEffect(() => {
			navigate({ to: "/login", replace: true });
		}, [navigate]);
		return null;
	},
);

const Wrapper = () => (
	<PageWrapper>
		<RedirectPage />
	</PageWrapper>
);

export default Wrapper;
