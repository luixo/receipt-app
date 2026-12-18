import React from "react";

import { getPathHooks, useNavigate } from "~app/hooks/navigation";

import { Peer } from "./peer";

const { useParams } = getPathHooks("/_protected/peers/$id");

export const PeerScreen = () => {
	const { id } = useParams();
	const navigate = useNavigate();

	const onPeerRemove = React.useCallback(() => {
		navigate({ to: "/peers", replace: true });
	}, [navigate]);

	return <Peer id={id} onRemove={onPeerRemove} />;
};
