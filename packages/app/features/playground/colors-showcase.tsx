import { Text } from "~components/text";
import { cn } from "~components/utils";
import { View } from "~components/view";

import { Group, Section } from "./showcase-section";

const colors = [
	["Default", "bg-default", "text-default-foreground"],
	["Primary", "bg-primary", "text-primary-foreground"],
	["Secondary", "bg-secondary", "text-secondary-foreground"],
	["Success", "bg-success", "text-success-foreground"],
	["Warning", "bg-warning", "text-warning-foreground"],
	["Danger", "bg-danger", "text-danger-foreground"],
	["Credit", "bg-credit", "text-credit-foreground"],
	["Debit", "bg-debit", "text-debit-foreground"],
] as const;

export const ColorsShowcase = () => (
	<Group title="Colors">
		<Section title="Background and foreground">
			<View className="flex-row flex-wrap gap-2">
				{colors.map(([name, background, foreground]) => (
					<View
						key={name}
						className={cn("min-w-32 flex-1 rounded-xl p-4", background)}
					>
						<Text className={cn("text-2xl font-bold", foreground)}>Aa</Text>
						<Text className={foreground}>{name}</Text>
					</View>
				))}
			</View>
		</Section>
	</Group>
);
