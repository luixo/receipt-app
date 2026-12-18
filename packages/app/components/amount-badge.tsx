import { suspendedFallback } from "~app/components/suspense-wrapper";
import { useConnectionIntentions } from "~app/hooks/use-connection-intentions";
import { useDebtsIntentions } from "~app/hooks/use-debts-intentions";
import { Badge } from "~components/badge";
import type { ViewReactNode } from "~components/view.web";

type Children = ViewReactNode | ((props: { amount: number }) => ViewReactNode);
const renderChildren = (children: Children, amount: number) =>
	typeof children === "function" ? children({ amount }) : children;

type Props = { children: Children };

export const AmountBadge: React.FC<Props & { amount?: number }> = ({
	children,
	amount = 0,
}) => (
	<Badge content={amount} color="danger" isInvisible={amount === 0}>
		{renderChildren(children, amount)}
	</Badge>
);

const Fallback: React.FC<Props> = ({ children }) => renderChildren(children, 0);

export const DebtIntentionsBadge = suspendedFallback<Props>(
	(props) => <AmountBadge {...props} amount={useDebtsIntentions()} />,
	Fallback,
);

export const ConnectionIntentionsBadge = suspendedFallback<Props>(
	(props) => <AmountBadge {...props} amount={useConnectionIntentions()} />,
	Fallback,
);
