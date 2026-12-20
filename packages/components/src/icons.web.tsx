import type React from "react";

import {
	ArrowDown,
	ArrowDown01,
	ArrowDown10,
	ArrowLeft,
	ArrowLeftFromLine,
	ArrowLeftRight,
	ArrowRight,
	ArrowRightFromLine,
	ChartCandlestick,
	Check,
	ChevronDown,
	CircleOff,
	Coins,
	Ellipsis,
	Eye,
	EyeOff,
	HandCoins,
	Inbox,
	Info,
	KeyRound,
	Link,
	ListFilter,
	LogIn,
	Minus,
	Moon,
	Pencil,
	Plus,
	ReceiptText,
	RefreshCw,
	RefreshCwOff,
	Search,
	Send,
	Settings,
	ShieldUser,
	Sun,
	Trash,
	TriangleAlert,
	Unlink,
	UserPen,
	UserRound,
	UserRoundPlus,
	UserStar,
	UsersRound,
	X,
} from "lucide-react";
import { keys } from "remeda";

import { cn } from "~components/utils";

const mapping = {
	refresh: RefreshCw,
	sync: RefreshCw,
	unsync: RefreshCwOff,
	incoming: ArrowLeftFromLine,
	outcoming: ArrowRightFromLine,
	debts: HandCoins,
	add: Plus,
	link: Link,
	pencil: Pencil,
	unlink: Unlink,
	receipt: ReceiptText,
	send: Send,
	zero: CircleOff,
	info: Info,
	filter: ListFilter,
	admin: ShieldUser,
	key: KeyRound,
	money: Coins,
	transfer: ArrowLeftRight,
	search: Search,
	editor: UserPen,
	owner: UserStar,
	viewer: UserRound,
	warning: TriangleAlert,
	trash: Trash,
	check: Check,
	close: X,
	inbox: Inbox,
	minus: Minus,
	plus: Plus,
	moon: Moon,
	sun: Sun,
	users: UsersRound,
	user: UserRound,
	"arrow-left": ArrowLeft,
	"arrow-right": ArrowRight,
	"arrow-down": ArrowDown,
	"chevron-down": ChevronDown,
	settings: Settings,
	login: LogIn,
	register: UserRoundPlus,
	"sort-down": ArrowDown10,
	"sort-up": ArrowDown01,
	exchange: ChartCandlestick,
	eye: Eye,
	"eye-off": EyeOff,
	ellipsis: Ellipsis,
} satisfies Record<string, typeof ArrowLeft>;

export type IconName = keyof typeof mapping;
export const iconNames = keys(mapping);

export type Props = Pick<
	React.ComponentProps<(typeof mapping)["eye"]>,
	"className" | "aria-label"
> & {
	onClick?: () => void;
	name: IconName;
	testID?: string;
};

export const Icon = ({
	name,
	className,
	testID,
	onClick,
	"aria-label": label,
	...props
}: Props) => {
	const Component = mapping[name];
	const icon = (
		<Component
			data-testid={testID ?? `${name}-icon`}
			className={cn("shrink-0", className)}
			aria-label={onClick ? undefined : label}
			{...props}
		/>
	);
	return onClick ? (
		<button
			type="button"
			className="shrink-0 cursor-pointer"
			aria-label={label}
			onClick={onClick}
			{...props}
		>
			{icon}
		</button>
	) : (
		icon
	);
};
