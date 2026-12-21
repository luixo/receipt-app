import type React from "react";

import type { Color } from "./tokens";
import { hueOffset, maxChroma, round } from "./tokens";

// WebKit clips out-of-gamut endpoints before interpolation, so sample intermediate chromas.
const chromas = Array.from({ length: 17 }, (_, i) =>
	round((i / 16) * maxChroma),
);
const rows = Array.from({ length: 128 }, (_, index) => {
	const l = round(1 - index / 127, 4);
	const stops = chromas.map((c) => `oklch(${l} ${c} var(--hue))`);
	return (
		<span
			key={l}
			className="flex-1"
			style={{
				backgroundImage: `linear-gradient(to right in oklab, ${stops.join(", ")})`,
			}}
		/>
	);
});

const drag = (pick: (x: number, y: number) => void) => {
	const move = (event: React.PointerEvent<HTMLDivElement>) => {
		const node = event.currentTarget;
		if (event.isPrimary && node.hasPointerCapture(event.pointerId)) {
			const rect = node.getBoundingClientRect();
			pick(
				(event.clientX - rect.left) / rect.width,
				(event.clientY - rect.top) / rect.height,
			);
		}
	};
	return {
		onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
			if (event.isPrimary && event.button === 0) {
				event.currentTarget.setPointerCapture(event.pointerId);
				move(event);
			}
		},
		onPointerMove: move,
	};
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const marker =
	"pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md ring-1 ring-black/60";

type Props = {
	color: Color;
	base?: Color;
	onChange: (color: Color) => void;
};

export const ColorPicker: React.FC<Props> = ({ color, base, onChange }) => {
	const h = (color.h + (base?.h ?? 0) + 360) % 360;
	const l = clamp((color.l + (base?.l ?? 0)) / 100);
	const c = Math.max(0, color.c + (base?.c ?? 0));
	return (
		<div
			className="relative aspect-square min-w-0 flex-1 select-none"
			aria-hidden="true"
		>
			<div
				data-testid="hue-ring"
				className="absolute inset-0 cursor-crosshair touch-none rounded-full"
				{...drag((x, y) => {
					if (Math.hypot(x - 0.5, y - 0.5) < 0.38) {
						return;
					}
					const hue = round(
						((Math.atan2(x - 0.5, 0.5 - y) * 180) / Math.PI + 360) % 360,
						2,
					);
					onChange({ ...color, h: base ? hueOffset(hue, base.h) : hue });
				})}
			>
				<div
					className="absolute inset-0 rounded-full"
					style={{
						background:
							"conic-gradient(in oklch longer hue, oklch(70% 0.16 0), oklch(70% 0.16 0))",
						maskImage:
							"radial-gradient(closest-side, transparent 80%, black 81%)",
					}}
				/>
				<div
					className="pointer-events-none absolute inset-0"
					style={{ rotate: `${h}deg` }}
				>
					<span className={marker} style={{ left: "50%", top: "5%" }} />
				</div>
			</div>
			<div
				data-testid="lightness-chroma-plane"
				className="absolute inset-[23%] flex cursor-crosshair touch-none flex-col rounded-md"
				style={{ "--hue": h } as React.CSSProperties}
				{...drag((x, y) => {
					onChange({
						l: round((1 - clamp(y)) * 100 - (base?.l ?? 0), 2),
						c: round(clamp(x) * maxChroma - (base?.c ?? 0), 4),
						h: color.h,
					});
				})}
			>
				<div className="pointer-events-none flex flex-1 flex-col overflow-hidden rounded-md ring-1 ring-zinc-500/25">
					{rows}
				</div>
				<span
					className={marker}
					style={{
						left: `${clamp(c / maxChroma) * 100}%`,
						top: `${(1 - l) * 100}%`,
						backgroundColor: `oklch(${l} ${c} ${h})`,
					}}
				/>
			</div>
		</div>
	);
};
