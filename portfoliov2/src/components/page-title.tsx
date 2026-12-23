import { Fragment } from "react";
import { Link } from "react-router";

export type Segment = { label: string; to?: string };

export function PageTitle({ title, path, children }: { title: string; path: Segment[]; children?: React.ReactNode }) {
	return (
		<div className="page-title">
			<h1>{title}</h1>
			<nav className="path" aria-label="Breadcrumb">
				{path.map((segment) => (
					<Fragment key={segment.label}>
						<span aria-hidden="true">/</span>
						{segment.to ? <Link to={segment.to}>{segment.label}</Link> : <span aria-current="page">{segment.label}</span>}
					</Fragment>
				))}
			</nav>
			{children}
		</div>
	);
}
