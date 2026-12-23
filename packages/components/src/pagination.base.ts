export type Props = {
	className?: string;
	isDisabled?: boolean;
	total: number;
	page: number;
	siblings?: number;
	boundaries?: number;
	showControls?: boolean;
	dotsJump?: number;
	loop?: boolean;
	onChange?: (page: number) => void;
};

type Item = {
	type: "previous" | "next" | "page" | "jump";
	target: number;
	isDisabled: boolean;
};

export const getPaginationItems = ({
	page,
	total,
	siblings = 1,
	boundaries = 1,
	dotsJump = 5,
	showControls,
	loop,
	isDisabled = false,
}: Props) => {
	const items: Item[] = [];
	if (showControls) {
		items.push({
			type: "previous",
			target: page <= 1 ? total : page - 1,
			isDisabled: isDisabled || (!loop && page <= 1),
		});
	}

	// Only visit the two edges and the window around the current page.
	let last = 0;
	const append = (start: number, end: number) => {
		const first = Math.max(last + 1, start);
		if (first > Math.min(end, total)) {
			return;
		}
		if (last > 0 && first > last + 2) {
			items.push({
				type: "jump",
				target:
					first <= page
						? Math.max(1, page - dotsJump)
						: Math.min(total, page + dotsJump),
				isDisabled,
			});
		} else if (last > 0 && first === last + 2) {
			items.push({ type: "page", target: last + 1, isDisabled });
		}
		for (let target = first; target <= Math.min(total, end); target += 1) {
			items.push({ type: "page", target, isDisabled });
			last = target;
		}
	};
	append(1, boundaries);
	append(page - siblings, Math.min(page + siblings, total - boundaries));
	append(total - boundaries + 1, total);

	if (showControls) {
		items.push({
			type: "next",
			target: page >= total ? 1 : page + 1,
			isDisabled: isDisabled || (!loop && page >= total),
		});
	}
	return items;
};
