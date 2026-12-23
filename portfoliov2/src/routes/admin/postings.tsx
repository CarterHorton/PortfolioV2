import { Link, useFetcher, useSubmit } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { ConfirmButton } from "../../components/confirm-button";
import { Notice } from "../../components/field";
import { Cell, Grid, Panel } from "../../components/grid";
import { PageTitle } from "../../components/page-title";
import { load, submit } from "../../lib/api.server";
import { formatDate } from "../../lib/format";
import type { FormResult, Image } from "../../lib/types";
import type { Route } from "./+types/postings";

type Row = { id: number; title: string; published: boolean; publishedAt?: string; startedAt?: string; notifiedAt?: string | null };

const kinds = [
	{ type: "projects", heading: "Projects", create: "New project" },
	{ type: "journals", heading: "Journals", create: "New journal" },
	{ type: "articles", heading: "Articles", create: "New article" },
] as const;

export async function loader({ request }: Route.LoaderArgs) {
	const [images, ...lists] = await Promise.all([
		load<Image[]>("/api/admin/images", request),
		...kinds.map((kind) => load<Row[]>(`/api/admin/${kind.type}`, request)),
	]);
	return { images, lists, now: Date.now() };
}

export async function action({ request }: Route.ActionArgs): Promise<FormResult> {
	const form = await request.formData();
	const kind = kinds.find((candidate) => candidate.type === form.get("type"));
	if (!kind) return { error: "Unknown kind of posting." };
	const path = `/api/admin/${kind.type}/${Number(form.get("id"))}`;
	if (form.get("intent") === "delete") {
		const result = await submit(path, request, { method: "DELETE" });
		return result.ok ? { message: "Deleted." } : result;
	}
	const result: FormResult & { sent?: number } = await submit(`${path}/notify`, request, { method: "POST" });
	return result.ok ? { message: `Emailed ${result.sent} ${result.sent === 1 ? "subscriber" : "subscribers"}.` } : result;
}

function status(row: Row, now: number): string {
	if (!row.published) return "Draft";
	return row.publishedAt && Date.parse(row.publishedAt) > now ? "Scheduled" : "Published";
}

function Images({ images }: { images: Image[] }) {
	const fetcher = useFetcher<FormResult>();
	return (
		<Panel>
			<h2>Images</h2>
			<fetcher.Form method="post" action="/admin/images" encType="multipart/form-data" className="section-row">
				<Input type="file" className="w-auto" name="image" accept="image/jpeg,image/png,image/gif,image/webp" aria-label="Image file" required />
				<Input name="alt" className="w-64" placeholder="Describe the picture" aria-label="Image description" />
				<Button variant="outline" disabled={fetcher.state !== "idle"}>
					Upload
				</Button>
				<Notice result={fetcher.data} />
			</fetcher.Form>
			{images.map((image) => (
				<Cell key={image.id} sm={2} md={2} lg={3}>
					<Card>
						<CardContent className="grid justify-items-start gap-3">
							<img className="picture" src={`/api/images/${image.id}`} alt={image.alt} width={image.width} height={image.height} loading="lazy" />
							<code>{`![${image.alt}](/api/images/${image.id})`}</code>
							<ConfirmButton
								destructive
								className="-ml-3"
								label={`Delete picture ${image.alt || image.id}`}
								title="Delete this picture?"
								description="Postings that use it will show a gap. This cannot be undone."
								onConfirm={() => fetcher.submit({ id: image.id }, { method: "delete", action: "/admin/images" })}
							>
								Delete
							</ConfirmButton>
						</CardContent>
					</Card>
				</Cell>
			))}
		</Panel>
	);
}

export default function Postings({ loaderData: { images, lists, now }, actionData }: Route.ComponentProps) {
	const post = useSubmit();
	return (
		<Grid>
			<PageTitle title="Postings" path={[{ label: "admin", to: "/admin" }, { label: "postings" }]}>
				<Notice result={actionData} />
			</PageTitle>
			{kinds.map(({ type, heading, create }, index) => (
				<Panel key={type}>
					<section className="table-scroll" aria-label={heading}>
						<div className="section-row">
							<h2>{heading}</h2>
							<Button asChild variant="outline">
								<Link to={`/admin/postings/${type}/new`}>
									{create}
								</Link>
							</Button>
						</div>
						<Table>
							<TableBody>
								{lists[index].map((row) => (
									<TableRow key={row.id}>
										<TableCell className="w-1/2 min-w-48 whitespace-normal">
											<Link to={`/admin/postings/${type}/${row.id}`}>{row.title}</Link>
										</TableCell>
										<TableCell>{status(row, now)}</TableCell>
										<TableCell>{formatDate(row.publishedAt ?? row.startedAt!)}</TableCell>
										<TableCell>
											<div className="flex justify-end gap-2">
												{type !== "projects" && status(row, now) === "Published" && (
													<ConfirmButton
														title={`Email subscribers about “${row.title}”?`}
														description="This can only be done once."
														disabled={row.notifiedAt != null}
														onConfirm={() => post({ type, id: row.id, intent: "notify" }, { method: "post" })}
													>
														{row.notifiedAt ? "Subscribers told" : "Tell subscribers"}
													</ConfirmButton>
												)}
												<ConfirmButton
													destructive
													label={`Delete ${row.title}`}
													title={`Delete “${row.title}”?`}
													description={type === "projects" ? "Its journals are deleted too. This cannot be undone." : "This cannot be undone."}
													onConfirm={() => post({ type, id: row.id, intent: "delete" }, { method: "post" })}
												>
													Delete
												</ConfirmButton>
											</div>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
						{lists[index].length === 0 && <p>None yet.</p>}
					</section>
				</Panel>
			))}
			<Images images={images} />
		</Grid>
	);
}
