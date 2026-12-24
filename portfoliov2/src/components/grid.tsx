import type { CSSProperties, ReactNode } from "react";

export function Grid({ children }: { children: ReactNode }) {
	return <div className="grid-page">{children}</div>;
}

type CellProps = { sm?: number; md?: number; lg?: number; children: ReactNode };
type PanelProps = CellProps & { tall?: boolean; label?: string };

export function Cell({ sm = 4, md = 8, lg = 12, children }: CellProps) {
	const style = { "--sm": sm, "--md": md, "--lg": lg } as CSSProperties;
	return <div className="cell" style={style}>{children}</div>;
}

/** On wide screens a tall panel is as high as two panels stacked beside it. */
export function Panel({ sm = 4, md = 8, lg = 12, tall = false, label, children }: PanelProps) {
	const style = { "--sm": sm, "--md": md, "--lg": lg } as CSSProperties;
	return (
		<div className={tall ? "cell panel lg:row-span-2" : "cell panel"} style={style} role={label && "region"} aria-label={label}>
			{children}
		</div>
	);
}
