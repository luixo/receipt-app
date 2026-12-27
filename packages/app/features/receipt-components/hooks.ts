import { useReceiptContext } from "./context";

export const useIsOwner = () => {
	const { selfPeerId, ownerPeerId } = useReceiptContext();
	return selfPeerId === ownerPeerId;
};

export const useCanEdit = () => {
	const { participants, selfPeerId } = useReceiptContext();
	return (
		useIsOwner() ||
		participants.some(
			({ peerId, role }) => peerId === selfPeerId && role === "editor",
		)
	);
};
