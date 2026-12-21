import React from "react";

import { entries, keys, omit } from "remeda";

import { useColorModes } from "~app/hooks/use-color-modes";
import { Icon } from "~components/icons";
import { cn } from "~components/utils";

import type { Color, Colors, Sizes, Token } from "./tokens";
import {
	channelGradient,
	colorCss,
	dimensions,
	paddings,
	parents,
	readDimensions,
	readPalette,
	sizeCss,
} from "./tokens";

const smallButton =
	"flex h-8 items-center justify-center gap-1 rounded-lg px-2 hover:bg-zinc-100 disabled:opacity-40 dark:hover:bg-zinc-800";

type ControlProps = {
	label: string;
	value: number;
	min?: number;
	max: number;
	step?: number;
	unit?: string;
	gradient?: string;
	onChange: (value: number) => void;
	onReset?: () => void;
	isDefault?: boolean;
};

const Control: React.FC<ControlProps> = ({
	label,
	value,
	min = 0,
	max,
	step = 1,
	unit = "px",
	gradient,
	onChange,
	onReset,
	isDefault,
}) => {
	const [draft, setDraft] = React.useState<string>();
	const id = React.useId();
	return (
		<div className="flex items-center gap-1 sm:gap-2">
			<label htmlFor={id} className="w-19 shrink-0">
				{label}
			</label>
			<input
				id={id}
				type="range"
				className={cn(
					"min-w-0 flex-1 cursor-pointer accent-blue-600",
					gradient
						? "h-2.5 appearance-none rounded-full ring-1 ring-zinc-500/25 [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-zinc-800 [&::-webkit-slider-thumb]:shadow-sm"
						: "h-8",
				)}
				style={{ backgroundImage: gradient }}
				min={min}
				max={max}
				step={step}
				value={value}
				onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
			/>
			<div
				className={cn(
					"flex items-center rounded-lg bg-zinc-100 px-2 tabular-nums dark:bg-zinc-800",
					gradient ? "w-20" : "w-16",
				)}
			>
				<input
					aria-label={label}
					type="number"
					className="h-8 min-w-0 flex-1 [appearance:textfield] text-right [&::-webkit-inner-spin-button]:appearance-none"
					min={min}
					max={max}
					step={step}
					value={draft ?? value}
					onChange={({ currentTarget }) => {
						setDraft(currentTarget.value);
						if (currentTarget.value !== "" && currentTarget.validity.valid) {
							onChange(currentTarget.valueAsNumber);
						}
					}}
					onKeyDown={(event) => {
						if (event.key === "Enter") {
							event.currentTarget.blur();
						}
					}}
					onBlur={() => setDraft(undefined)}
				/>
				<span className="ml-1 text-zinc-500 dark:text-zinc-400">{unit}</span>
			</div>
			{onReset ? (
				<button
					type="button"
					className={smallButton}
					title={`Reset ${label}`}
					onClick={onReset}
					disabled={isDefault}
				>
					<Icon name="refresh" className="size-3.5" />
				</button>
			) : null}
		</div>
	);
};

const swatches = [
	"accent",
	"success",
	"warning",
	"danger",
	"background",
	"surface",
	"default",
	"muted",
	"foreground",
] as const;
const channels = {
	l: { label: "Lightness", step: 0.01, max: 100, unit: "%" },
	c: { label: "Chroma", step: 0.0001, max: 0.4, unit: "" },
	h: { label: "Hue", step: 0.01, max: 360, unit: "°" },
};

type ColorProps = {
	token: Token;
	setToken: (token: Token) => void;
	color: Color;
	onChange: (value: Color) => void;
	onReset: () => void;
};

const ColorControls: React.FC<ColorProps> = ({
	token,
	setToken,
	color,
	onChange,
	onReset,
}) => {
	const parent = parents[token];
	return (
		<>
			<div className="mb-1 flex justify-between">
				{swatches.map((name) => (
					<button
						key={name}
						type="button"
						title={`--${name}`}
						aria-label={`--${name}`}
						aria-pressed={token === name}
						className="size-6 rounded-full border border-black/15 aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-blue-500 dark:border-white/20"
						style={{ backgroundColor: `var(--${name})` }}
						onClick={() => setToken(name)}
					/>
				))}
			</div>
			<div className="flex items-center gap-2">
				<output
					aria-label={`Preview --${token}`}
					className="size-8 shrink-0 rounded-lg border border-black/15 dark:border-white/20"
					style={{ backgroundColor: `var(--${token})` }}
				/>
				<select
					aria-label="Color token"
					className="h-9 min-w-0 flex-1 rounded-lg bg-zinc-100 px-2 font-mono dark:bg-zinc-800"
					value={token}
					onChange={(event) => setToken(event.currentTarget.value as Token)}
				>
					{keys(parents).map((name) => (
						<option key={name} value={name}>{`--${name}`}</option>
					))}
				</select>
				<button
					type="button"
					className={smallButton}
					title="Reset color"
					onClick={onReset}
				>
					<Icon name="refresh" className="size-4" />
				</button>
			</div>
			<p className="text-zinc-600 dark:text-zinc-400">
				{parent ? (
					<>
						OKLCH offsets from{" "}
						<button
							type="button"
							className="font-mono underline"
							onClick={() => setToken(parent)}
						>
							{`--${parent}`}
						</button>
					</>
				) : (
					"OKLCH base color"
				)}
			</p>
			{entries(channels).map(([channel, control]) => {
				const max = parent && channel === "h" ? 180 : control.max;
				return (
					<Control
						key={`${token}:${channel}`}
						{...control}
						min={parent ? -max : 0}
						max={max}
						gradient={channelGradient(token, channel, color, max)}
						value={color[channel]}
						onChange={(value) => onChange({ ...color, [channel]: value })}
					/>
				);
			})}
		</>
	);
};

type SizeProps = {
	sizes: Sizes;
	defaults: ReturnType<typeof readDimensions>;
	setSizes: (sizes: Sizes) => void;
};

const SizeControls: React.FC<SizeProps> = ({ sizes, defaults, setSizes }) => {
	const control = (name: keyof Sizes, fallback: number) => ({
		step: 0.25,
		value: sizes[name] ?? fallback,
		isDefault: sizes[name] === undefined,
		onChange: (value: number) => setSizes({ ...sizes, [name]: value }),
		onReset: () => setSizes(omit(sizes, [name])),
	});
	return (
		<>
			<p className="text-zinc-600 dark:text-zinc-400">
				Shared across both color modes
			</p>
			{entries(dimensions).map(([name, dimension]) => (
				<Control
					key={name}
					{...dimension}
					{...control(name, defaults[name])}
					min={name === "spacing" ? 2 : 0}
				/>
			))}
			<h3 className="mt-2 font-semibold">Padding</h3>
			{entries(paddings).map(([name, { units }]) => (
				<Control
					key={name}
					label={name}
					max={40}
					{...control(name, (sizes.spacing ?? defaults.spacing) * units)}
				/>
			))}
		</>
	);
};

type Props = { original: Colors; defaults: ReturnType<typeof readDimensions> };

const Panel: React.FC<Props> = ({ original, defaults }) => {
	const {
		selected: [selected, setSelected, clearSelected],
		system: [system],
	} = useColorModes();
	const mode = selected ?? system;
	const [right, setRight] = React.useState(true);
	const [collapsed, setCollapsed] = React.useState(false);
	const [preview, setPreview] = React.useState(true);
	const [tab, setTab] = React.useState<"Colors" | "Sizes" | "CSS">("Colors");
	const [token, setToken] = React.useState<Token>("accent");
	const [colors, setColors] = React.useState(original);
	const [sizes, setSizes] = React.useState<Sizes>({});
	const color = colors[mode][token];
	const changeColor = (next: Color) =>
		setColors({
			...colors,
			[mode]: { ...colors[mode], [token]: next },
		});
	const css = [
		colorCss("light", colors.light, original.light),
		colorCss("dark", colors.dark, original.dark),
		sizeCss(sizes),
	]
		.filter(Boolean)
		.join("\n\n");
	return (
		<aside
			aria-label="Theme tuner"
			className={cn(
				"fixed bottom-3 z-9999 flex max-h-[65dvh] max-w-[calc(100vw-24px)] flex-col rounded-2xl border border-zinc-200 bg-white text-xs text-zinc-900 shadow-2xl [--radius:8px] [--spacing:4px] sm:max-h-[calc(100dvh-24px)] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 [&_button:enabled]:cursor-pointer",
				right ? "right-3" : "left-3",
				!collapsed && "w-[344px]",
			)}
		>
			{preview && css ? <style>{css}</style> : null}
			{collapsed ? (
				<button
					type="button"
					className="flex items-center gap-2 px-4 py-3 font-medium"
					onClick={() => setCollapsed(false)}
				>
					<span className="size-3 rounded-full bg-accent" />
					Theme tuner
				</button>
			) : (
				<>
					<div className="flex items-center p-2">
						<h2 className="mr-auto pl-2 text-sm font-semibold">Theme tuner</h2>
						<button
							type="button"
							className={smallButton}
							title="Switch color mode"
							onClick={() => {
								if (mode === system) {
									void setSelected(mode === "dark" ? "light" : "dark");
								} else {
									void clearSelected();
								}
							}}
						>
							<Icon
								name={mode === "dark" ? "moon" : "sun"}
								className="size-4"
							/>
							{mode === "dark" ? "Dark" : "Light"}
						</button>
						<button
							type="button"
							className={smallButton}
							title={right ? "Move left" : "Move right"}
							onClick={() => setRight(!right)}
						>
							<Icon
								name={right ? "arrow-left" : "arrow-right"}
								className="size-4"
							/>
						</button>
						<button
							type="button"
							className={smallButton}
							title="Minimize"
							onClick={() => setCollapsed(true)}
						>
							<Icon name="minus" className="size-4" />
						</button>
					</div>
					<div className="mx-3 flex rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
						{(["Colors", "Sizes", "CSS"] as const).map((name) => (
							<button
								key={name}
								type="button"
								className="h-8 flex-1 rounded-lg font-medium aria-pressed:bg-white aria-pressed:shadow-sm dark:aria-pressed:bg-zinc-700"
								aria-pressed={name === tab}
								onClick={() => setTab(name)}
							>
								{name}
							</button>
						))}
					</div>
					<div
						key={tab}
						className="flex min-h-0 [scrollbar-width:thin] flex-col gap-2 overflow-y-auto overscroll-contain p-4 *:shrink-0"
					>
						{tab === "Colors" ? (
							<ColorControls
								key={mode}
								token={token}
								setToken={setToken}
								color={color}
								onChange={changeColor}
								onReset={() => changeColor(original[mode][token])}
							/>
						) : null}
						{tab === "Sizes" ? (
							<SizeControls
								sizes={sizes}
								defaults={defaults}
								setSizes={setSizes}
							/>
						) : null}
						{tab === "CSS" ? (
							<>
								<p>Copy your changes before reloading.</p>
								<textarea
									readOnly
									aria-label="Theme CSS"
									className="h-52 min-h-24 resize-none rounded-xl bg-zinc-100 p-3 font-mono dark:bg-zinc-800"
									value={css}
									placeholder="Adjust a color or size to generate CSS."
									onFocus={(event) => event.currentTarget.select()}
								/>
							</>
						) : null}
					</div>
					<div className="flex items-center justify-between border-t border-zinc-200 px-3 py-2 dark:border-zinc-700">
						<label className="flex cursor-pointer items-center gap-2 pl-1">
							<input
								type="checkbox"
								checked={preview}
								onChange={(event) => setPreview(event.currentTarget.checked)}
								className="size-4 accent-blue-600"
							/>
							Live preview
						</label>
						<button
							type="button"
							className={smallButton}
							disabled={!css}
							onClick={() => {
								setColors(original);
								setSizes({});
							}}
						>
							Reset all
						</button>
					</div>
				</>
			)}
		</aside>
	);
};

export const ThemeTuner = () => {
	const [theme, setTheme] = React.useState<Props>();
	if (theme) {
		return <Panel {...theme} />;
	}
	return (
		<span
			hidden
			ref={(node) => {
				if (node) {
					setTheme({
						original: {
							light: readPalette(node, "light"),
							dark: readPalette(node, "dark"),
						},
						defaults: readDimensions(),
					});
				}
			}}
		/>
	);
};
