import { Form, Link } from "react-router";
import { Notice } from "../../components/field";
import { Grid } from "../../components/grid";
import { PageTitle } from "../../components/page-title";
import { load, submit } from "../../lib/api.server";
import { formatDate } from "../../lib/format";
import type { FormResult } from "../../lib/types";
import type { Route } from "./+types/postings";

type Row = { id: number; title: string; published: boolean; publishedAt?: string; startedAt?: string };

const kinds = [
	{ type: "projects", heading: "Projects", create: "New project" },
	{ type: "journals", heading: "Journals", create: "New journal" },
	{ type: "articles", heading: "Articles", create: "New article" },
] as const;

export async function loader({ request }: Route.LoaderArgs) {
	const lists = await Promise.all(kinds.map((kind) => load<Row[]>(`/api/admin/${kind.type}`, request)));
	return { lists, now: Date.now() };
}

export async function action({ request }: Route.ActionArgs): Promise<FormResult> {
	const form = await request.formData();
	const kind = kinds.find((candidate) => candidate.type === form.get("type"));
	if (!kind) return { error: "Unknown kind of posting." };
	const result = await submit(`/api/admin/${kind.type}/${Number(form.get("id"))}`, request, { method: "DELETE" });
	return result.ok ? { message: "Deleted." } : result;
}

function status(row: Row, now: number): string {
	if (!row.published) return "Draft";
	return row.publishedAt && Date.parse(row.publishedAt) > now ? "Scheduled" : "Published";
}

export default function Postings({ loaderData: { lists, now }, actionData }: Route.ComponentProps) {
	return (
		<Grid>
			<PageTitle title="Postings" path={[{ label: "admin", to: "/admin" }, { label: "postings" }]}>
				<Notice result={actionData} />
			</PageTitle>
			{kinds.map(({ type, heading, create }, index) => (
				<section key={type} className="table-scroll" aria-label={heading}>
					<div className="section-row">
						<h2>{heading}</h2>
						<Link className="button quiet" to={`/admin/postings/${type}/new`}>
							{create}
						</Link>
					</div>
					<table>
						<tbody>
							{lists[index].map((row) => (
								<tr key={row.id}>
									<td>
										<Link to={`/admin/postings/${type}/${row.id}`}>{row.title}</Link>
									</td>
									<td>{status(row, now)}</td>
									<td>{formatDate(row.publishedAt ?? row.startedAt!)}</td>
									<td className="row-actions">
										<Form
											method="post"
											onSubmit={(event) => {
												const extra = type === "projects" ? " and all of its journals" : "";
												if (!confirm(`Delete “${row.title}”${extra}?`)) event.preventDefault();
											}}
										>
											<input type="hidden" name="type" value={type} />
											<input type="hidden" name="id" value={row.id} />
											<button className="link-button danger" aria-label={`Delete ${row.title}`}>
												Delete
											</button>
										</Form>
									</td>
								</tr>
							))}
						</tbody>
					</table>
					{lists[index].length === 0 && <p>None yet.</p>}
				</section>
			))}
		</Grid>
	);
}
