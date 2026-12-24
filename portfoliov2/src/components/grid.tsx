import type { CSSProperties, ReactNode } from "react";

export function Grid({ children }: { children: ReactNode }) {
	return <div className="grid-page">{children}</div>;
}

type CellProps = { sm?: number; md?: number; lg?: number; children: ReactNode };

export function Cell({ sm = 4, md = 8, lg = 12, children }: CellProps) {
	const style = { "--sm": sm, "--md": md, "--lg": lg } as CSSProperties;
	return <div className="cell" style={style}>{children}</div>;
}

export function Panel({ sm = 4, md = 8, lg = 12, label, children }: CellProps & { label?: string }) {
	const style = { "--sm": sm, "--md": md, "--lg": lg } as CSSProperties;
	return (
		<div className="cell panel" style={style} role={label && "region"} aria-label={label}>
			{children}
		</div>
	);
}
