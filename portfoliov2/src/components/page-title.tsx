import { Fragment } from "react";
import { Link } from "react-router";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Panel } from "./grid";

export type Segment = { label: string; to?: string };

export function PageTitle({ title, path, children }: { title: string; path: Segment[]; children?: React.ReactNode }) {
	return (
		<Panel lg={8}>
			<div className="page-title">
				<h1>{title}</h1>
				<Breadcrumb>
					<BreadcrumbList className="gap-0 font-mono wrap-anywhere">
						{path.map((segment) => (
							<Fragment key={segment.label}>
								<BreadcrumbSeparator>/</BreadcrumbSeparator>
								<BreadcrumbItem>
									{segment.to ? (
										<BreadcrumbLink asChild className="text-inherit no-underline hover:text-link hover:underline">
											<Link to={segment.to}>{segment.label}</Link>
										</BreadcrumbLink>
									) : (
										<BreadcrumbPage>{segment.label}</BreadcrumbPage>
									)}
								</BreadcrumbItem>
							</Fragment>
						))}
					</BreadcrumbList>
				</Breadcrumb>
				{children}
			</div>
		</Panel>
	);
}
