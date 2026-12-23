import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Cell, Grid, Panel } from "../../components/grid";
import { PageTitle } from "../../components/page-title";
import { load } from "../../lib/api.server";
import { formatDate } from "../../lib/format";
import type { Route } from "./+types/statistics";

type Count = { name: string; views: number };
type Day = { date: string; visitors: number; views: number; botViews: number };
type CloudflareDay = { date: string; requests: number; pageViews: number; visitors: number };
type Stats = {
	daily: Day[];
	bots: Count[];
	projects: Count[];
	pages: Count[];
	cloudflare: { status: "ok"; days: CloudflareDay[] } | { status: "error"; message: string } | { status: "not-configured" };
};

export const loader = ({ request }: Route.LoaderArgs) => load<Stats>("/api/admin/stats", request);

const sum = <T,>(rows: T[], pick: (row: T) => number) => rows.reduce((total, row) => total + pick(row), 0).toLocaleString("en-US");

function Tile({ label, value }: { label: string; value: string }) {
	return (
		<Cell sm={2} md={2} lg={3}>
			<Card>
				<CardContent>
					<p>{label}</p>
					<strong className="font-mono text-3xl">{value}</strong>
				</CardContent>
			</Card>
		</Cell>
	);
}

function DailyVisitors({ days }: { days: Day[] }) {
	const [picked, setPicked] = useState<Day | null>(null);
	const max = Math.max(1, ...days.map((day) => day.visitors));
	return (
		<figure className="columns-chart">
			<div className="columns" role="img" aria-label={`Daily visitors for ${days.length} days, peaking at ${max}`} onPointerLeave={() => setPicked(null)}>
				{days.map((day) => (
					<span key={day.date} onPointerEnter={() => setPicked(day)}>
						<i style={{ height: `${(day.visitors / max) * 100}%` }} />
					</span>
				))}
			</div>
			<figcaption>
				{picked
					? `${formatDate(picked.date)}: ${picked.visitors} visitors, ${picked.views} views`
					: `${formatDate(days[0].date)} to ${formatDate(days.at(-1)!.date)}, busiest day ${max}`}
			</figcaption>
		</figure>
	);
}

function Ranking({ title, rows, empty }: { title: string; rows: Count[]; empty: string }) {
	const max = Math.max(1, ...rows.map((row) => row.views));
	return (
		<Cell sm={4} md={8} lg={4}>
			<Card>
				<CardHeader>
					<CardTitle>
						<h3>{title}</h3>
					</CardTitle>
				</CardHeader>
				<CardContent>
					{rows.length === 0 && <p>{empty}</p>}
					<ol className="ranking">
						{rows.map((row) => (
							<li key={row.name}>
								<span>{row.name}</span>
								<span>{row.views}</span>
								<i style={{ width: `${(row.views / max) * 100}%` }} />
							</li>
						))}
					</ol>
				</CardContent>
			</Card>
		</Cell>
	);
}

export default function Statistics({ loaderData: { daily, bots, projects, pages, cloudflare } }: Route.ComponentProps) {
	return (
		<Grid>
			<PageTitle title="Statistics" path={[{ label: "admin" }]}>
				<p className="lead">The last 30 days.</p>
			</PageTitle>
			<Panel>
				<Tile label="Daily visitors, added up" value={sum(daily, (day) => day.visitors)} />
				<Tile label="Page views" value={sum(daily, (day) => day.views)} />
				<Tile label="Robot views" value={sum(daily, (day) => day.botViews)} />
				<Tile label="Visitors today" value={String(daily.at(-1)?.visitors ?? 0)} />
			</Panel>
			<Panel>
				<h2>Visitors by day</h2>
				<DailyVisitors days={daily} />
			</Panel>
			<Panel>
				<Ranking title="Popular projects" rows={projects} empty="No project has been viewed yet." />
				<Ranking title="Popular pages" rows={pages} empty="No page has been viewed yet." />
				<Ranking title="Robots" rows={bots} empty="No robot has visited yet." />
			</Panel>
			<Panel>
				<h2>From Cloudflare</h2>
				{cloudflare.status === "ok" ? (
					<>
						<Tile label="Unique visitors, added up" value={sum(cloudflare.days, (day) => day.visitors)} />
						<Tile label="Page views" value={sum(cloudflare.days, (day) => day.pageViews)} />
						<Tile label="Requests" value={sum(cloudflare.days, (day) => day.requests)} />
					</>
				) : (
					<p className="empty">
						{cloudflare.status === "error"
							? `Cloudflare did not answer: ${cloudflare.message}`
							: "Not connected. Set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ZONE_ID to see its numbers here."}
					</p>
				)}
			</Panel>
		</Grid>
	);
}
