import { useState } from "react";
import { data, Form, redirect, useNavigation } from "react-router";
import { Field, Notice } from "../../components/field";
import { Grid } from "../../components/grid";
import { PageTitle } from "../../components/page-title";
import { load, submit } from "../../lib/api.server";
import type { FormResult } from "../../lib/types";
import type { Route } from "./+types/editor";

const JOURNAL_LIMIT = 2000;
const types = { projects: "project", journals: "journal", articles: "article" } as const;
type Type = keyof typeof types;

type Posting = {
	title: string;
	slug: string;
	description: string;
	body?: string;
	published: boolean;
	publishedAt?: string;
	projectId?: number;
	tech?: string[];
	repo?: string | null;
	demoUrl?: string | null;
	startedAt?: string;
	endedAt?: string | null;
};

function requireType(value: string): Type {
	if (!Object.hasOwn(types, value)) throw data("Page not found.", { status: 404 });
	return value as Type;
}

export async function loader({ request, params }: Route.LoaderArgs) {
	const type = requireType(params.type);
	const isNew = params.id === "new";
	const [posting, projects] = await Promise.all([
		isNew ? null : load<Posting>(`/api/admin/${type}/${encodeURIComponent(params.id)}`, request),
		type === "journals" ? load<{ id: number; title: string }[]>("/api/admin/projects", request) : [],
	]);
	return { type, posting, projects, today: new Date().toISOString().slice(0, 10) };
}

export async function action({ request, params }: Route.ActionArgs) {
	const type = requireType(params.type);
	const form = await request.formData();
	const text = (name: string) => String(form.get(name) ?? "").trim();
	const common = {
		title: text("title"),
		slug: text("slug"),
		description: text("description"),
		published: form.has("published"),
	};
	const body =
		type === "projects"
			? {
					...common,
					tech: text("tech").split(",").map((name) => name.trim()).filter(Boolean),
					repo: text("repo") || null,
					demoUrl: text("demoUrl") || null,
					startedAt: text("startedAt"),
					endedAt: text("endedAt") || null,
				}
			: {
					...common,
					body: text("body").replaceAll("\r\n", "\n"),
					publishedAt: text("publishedAt"),
					...(type === "journals" && { projectId: Number(text("projectId")) }),
				};
	const isNew = params.id === "new";
	const result = await submit(isNew ? `/api/admin/${type}` : `/api/admin/${type}/${encodeURIComponent(params.id)}`, request, {
		method: isNew ? "POST" : "PUT",
		body,
	});
	if (result.ok) throw redirect("/admin/postings");
	return data(result, { status: 400 });
}

function BodyEditor({ initial, limit, error }: { initial: string; limit?: number; error?: string }) {
	const [body, setBody] = useState(initial);

	return (
		<div className="field wide">
			<label htmlFor="body">Text (Markdown)</label>
			<textarea id="body" name="body" rows={18} required value={body} onChange={(event) => setBody(event.target.value)} />
			{limit && (
				<p className={body.trim().length > limit ? "error" : "hint"}>
					{body.trim().length} of {limit} characters
				</p>
			)}
			{error && <p className="error">{error}</p>}
			<div className="actions">
				<label className="button quiet">
					Load a .md file
					<input
						type="file"
						className="visually-hidden"
						accept=".md,.markdown,text/markdown,text/plain"
						onChange={async (event) => {
							const file = event.target.files?.[0];
							if (file) setBody(await file.text());
						}}
					/>
				</label>
			</div>
		</div>
	);
}

export default function Editor({ loaderData, actionData, params }: Route.ComponentProps) {
	const { type, posting, projects, today } = loaderData;
	const busy = useNavigation().state !== "idle";
	const errors = (actionData as FormResult | undefined)?.fields ?? {};
	const day = (iso?: string | null) => iso?.slice(0, 10);
	const heading = `${posting ? "Edit" : "New"} ${types[type]}`;

	return (
		<Grid>
			<PageTitle title={heading} path={[{ label: "admin", to: "/admin" }, { label: "postings", to: "/admin/postings" }, { label: params.id }]} />
			<Form method="post" className="form-block wide stack" key={`${type}-${params.id}`}>
				{type === "journals" && (
					<Field label="Project" name="projectId" error={errors.projectId}>
						<select id="projectId" name="projectId" defaultValue={posting?.projectId} required>
							{projects.map((project) => (
								<option key={project.id} value={project.id}>
									{project.title}
								</option>
							))}
						</select>
					</Field>
				)}
				<Field label="Title" name="title" defaultValue={posting?.title} error={errors.title} required maxLength={200} />
				<Field label="Slug" name="slug" defaultValue={posting?.slug} error={errors.slug} hint="The end of the web address. Leave empty to make one from the title." />
				<Field label="Description" name="description" error={errors.description}>
					<textarea id="description" name="description" rows={3} defaultValue={posting?.description} required={type !== "journals"} />
				</Field>
				{type === "projects" ? (
					<>
						<Field label="Built with" name="tech" defaultValue={posting?.tech?.join(", ")} hint="Separate with commas." error={errors.tech} />
						<Field label="GitHub repository" name="repo" defaultValue={posting?.repo ?? ""} placeholder="CarterHorton/portfolio" error={errors.repo} />
						<Field label="Live link" name="demoUrl" type="url" defaultValue={posting?.demoUrl ?? ""} error={errors.demoUrl} />
						<Field label="Started" name="startedAt" type="date" defaultValue={day(posting?.startedAt) ?? today} required error={errors.startedAt} />
						<Field label="Finished" name="endedAt" type="date" defaultValue={day(posting?.endedAt)} hint="Leave empty while you are still working on it." />
					</>
				) : (
					<>
						<BodyEditor initial={posting?.body ?? ""} limit={type === "journals" ? JOURNAL_LIMIT : undefined} error={errors.body} />
						<Field
							label="Date"
							name="publishedAt"
							type="date"
							defaultValue={day(posting?.publishedAt) ?? today}
							required
							hint="Use the original date for older posts. A future date hides the post until then."
						/>
					</>
				)}
				<label className="check">
					<input type="checkbox" name="published" defaultChecked={posting?.published} /> Published
				</label>
				<button className="button" disabled={busy}>
					Save
				</button>
				<Notice result={actionData as FormResult | undefined} />
			</Form>
		</Grid>
	);
}
