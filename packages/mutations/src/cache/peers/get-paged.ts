import type { PeerId } from "~db/ids";
import { addToArray } from "~utils/array";

import type { ControllerContext } from "../../types";
import { applyWithRevert, getAllInputs } from "../utils";

const remove = ({ queryClient, trpc }: ControllerContext, peerId: PeerId) => {
	const inputs = getAllInputs<"peers.getPaged">(
		queryClient,
		trpc.peers.getPaged.queryKey(),
	);
	const removed = [];
	for (const input of inputs) {
		const key = trpc.peers.getPaged.queryKey(input);
		const page = queryClient.getQueryData(key);
		if (!page) {
			continue;
		}
		const index = page.items.indexOf(peerId);
		if (index === -1) {
			continue;
		}
		removed.push({ key, index });
		queryClient.setQueryData(key, {
			...page,
			count: page.count - 1,
			items: page.items.filter((id) => id !== peerId),
		});
	}
	return removed;
};

export const getController = ({ queryClient, trpc }: ControllerContext) => ({
	invalidate: () =>
		queryClient.invalidateQueries(trpc.peers.getPaged.queryFilter()),
});

export const getRevertController = (context: ControllerContext) => ({
	remove: (peerId: PeerId) =>
		applyWithRevert(
			() => remove(context, peerId),
			(removed) => {
				for (const { key, index } of removed) {
					context.queryClient.setQueryData(key, (page) => {
						if (!page || page.items.includes(peerId)) {
							return;
						}
						return {
							...page,
							count: page.count + 1,
							items: addToArray(page.items, peerId, index),
						};
					});
				}
			},
			() => {
				// Deletion changes every page's total and can shift rows across pages.
				void getController(context).invalidate();
			},
		),
});
