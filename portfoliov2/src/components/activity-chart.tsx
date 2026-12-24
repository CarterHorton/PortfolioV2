import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "../lib/format";
import type { Activity } from "../lib/types";

function level(count: number, max: number): number {
	return count === 0 ? 0 : Math.max(1, Math.ceil((count / max) * 4));
}

export function ActivityChart({ activity }: { activity: Activity }) {
	const [picked, setPicked] = useState<Activity["days"][number] | null>(null);
	const { days, total, source } = activity;
	const max = Math.max(1, ...days.map((day) => day.count));
	const offset = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();
	const noun = source === "contributions" ? "contributions" : "public actions";
	const summary = `${total} ${noun} in the last ${days.length > 31 ? "year" : `${days.length} days`}`;

	return (
		<figure className="activity">
			<figcaption>{summary}</figcaption>
			<div className="activity-scroll">
				<div className="activity-grid" data-short={days.length <= 31 || undefined} role="img" aria-label={summary} onPointerLeave={() => setPicked(null)}>
					{days.map((day, index) => (
						<span
							key={day.date}
							data-level={level(day.count, max)}
							style={index === 0 ? { gridRowStart: offset + 1 } : undefined}
							onPointerEnter={() => setPicked(day)}
						/>
					))}
				</div>
			</div>
			<p className="activity-readout" aria-hidden="true">
				{picked ? `${formatDate(picked.date)}: ${picked.count}` : "Hover a day for its count."}
			</p>
			<details>
				<summary>See it as a table</summary>
				<div className="table-scroll">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Day</TableHead>
								<TableHead>Count</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{days
								.filter((day) => day.count > 0)
								.reverse()
								.map((day) => (
									<TableRow key={day.date}>
										<TableCell>{formatDate(day.date)}</TableCell>
										<TableCell>{day.count}</TableCell>
									</TableRow>
								))}
						</TableBody>
					</Table>
				</div>
			</details>
		</figure>
	);
}
