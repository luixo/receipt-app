import React from "react";

import { BackLink } from "~components/back-link";
import { ButtonLink, CardLink, Link } from "~components/link";
import { Pagination } from "~components/pagination";
import { Tabs } from "~components/tabs";
import { Text } from "~components/text";

import type { Examples } from "./showcases";

const LinkExample = () => (
	<>
		<Link to="/login">Login link</Link>
		<Link to="/login" className="text-foreground">
			Foreground link
		</Link>
		<Link to="/login" disabled>
			Disabled link
		</Link>
	</>
);

const BackLinkExample = () => <BackLink to="/login" />;

const ButtonLinkExample = () => (
	<>
		<ButtonLink to="/register">Register</ButtonLink>
		<ButtonLink to="/register" isDisabled>
			Disabled
		</ButtonLink>
		<ButtonLink to="/register" isPending>
			Registering
		</ButtonLink>
	</>
);

const CardLinkExample = () => (
	<CardLink to="/login">
		<Text>Login</Text>
	</CardLink>
);

const TabsExample = () => (
	<Tabs
		tabs={[
			"Recent",
			"Waiting for approval",
			"Shared with me",
			"Archived receipts",
		]}
	>
		{(tab) => <Text>Selected: {tab}</Text>}
	</Tabs>
);

const PaginationExample = () => {
	const [page, setPage] = React.useState(1);
	const [middle, setMiddle] = React.useState(10);
	const [last, setLast] = React.useState(3);
	return (
		<>
			<Pagination total={20} siblings={0} page={page} onChange={setPage} />
			<Text>Page: {page}</Text>
			<Pagination total={20} siblings={0} page={middle} onChange={setMiddle} />
			<Pagination total={3} page={last} onChange={setLast} showControls />
			<Pagination total={3} page={2} showControls isDisabled />
		</>
	);
};

export const navigation = {
	"Text links": LinkExample,
	"Back link": BackLinkExample,
	"Button links": ButtonLinkExample,
	"Card link": CardLinkExample,
	"Scrollable tabs": TabsExample,
	Pagination: PaginationExample,
} satisfies Examples<"Navigation">;
