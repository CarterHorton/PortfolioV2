import { useEffect, useRef, useState } from "react";
import { data, Form, redirect, useFetcher, useNavigation } from "react-router";
import { Button } from "@/components/ui/button";
import { Field, Notice } from "../../components/field";
import { Grid } from "../../components/grid";
import { PageTitle } from "../../components/page-title";
import { Prose } from "../../components/prose";
import { load, submit } from "../../lib/api.server";
import type { FormResult, Image } from "../../lib/types";
import type { Route } from "./+types/editor";

const JOURNAL_LIMIT = 2000;
const types = { projects: "project", journals: "journal", articles: "article" } as const;
type Type = keyof typeof types;

type Posting = {
	title: string;
	slug: string;
	description: string;
	body?: string;
	imageId: number | null;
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
	const [posting, projects, images] = await Promise.all([
		isNew ? null : load<Posting>(`/api/admin/${type}/${encodeURIComponent(params.id)}`, request),
		type === "journals" ? load<{ id: number; title: string }[]>("/api/admin/projects", request) : [],
		load<Image[]>("/api/admin/images", request),
	]);
	return { type, posting, projects, images, today: new Date().toISOString().slice(0, 10) };
}

export async function action({ request, params }: Route.ActionArgs) {
	const type = requireType(params.type);
	const form = await request.formData();
	const text = (name: string) => String(form.get(name) ?? "").trim();
	const common = {
		title: text("title"),
		slug: text("slug"),
		description: text("description"),
		imageId: Number(text("imageId")) || null,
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
	const area = useRef<HTMLTextAreaElement>(null);
	const inserted = useRef<number | null>(null);
	const preview = useFetcher<{ html: string }>();
	const upload = useFetcher<FormResult & Partial<Image>>();

	useEffect(() => {
		const image = upload.data;
		if (upload.state !== "idle" || !image?.id || inserted.current === image.id) return;
		inserted.current = image.id;
		area.current?.setRangeText(`![${image.alt ?? ""}](/api/images/${image.id})`);
		setBody(area.current?.value ?? "");
	}, [upload.state, upload.data]);

	function uploadPicture(file: File) {
		const form = new FormData();
		form.set("image", file);
		form.set("alt", prompt("Describe this picture for people who cannot see it") ?? "");
		upload.submit(form, { method: "post", action: "/admin/images", encType: "multipart/form-data" });
	}

	return (
		<div className="field wide">
			<label htmlFor="body">Text (Markdown)</label>
			<textarea id="body" name="body" ref={area} rows={18} required value={body} onChange={(event) => setBody(event.target.value)} />
			{limit && (
				<p className={body.trim().length > limit ? "error" : "hint"}>
					{body.trim().length} of {limit} characters
				</p>
			)}
			{error && <p className="error">{error}</p>}
			<div className="actions">
				<Button asChild variant="outline">
					<label>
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
				</Button>
				<Button asChild variant="outline">
					<label>
						Insert a picture
						<input
							type="file"
							className="visually-hidden"
							accept="image/jpeg,image/png,image/gif,image/webp"
							onChange={(event) => {
								const file = event.target.files?.[0];
								if (file) uploadPicture(file);
								event.target.value = "";
							}}
						/>
					</label>
				</Button>
				<Button type="button" variant="outline" onClick={() => preview.submit({ body }, { method: "post", action: "/admin/preview" })}>
					Preview
				</Button>
			</div>
			<Notice result={upload.data?.error ? upload.data : undefined} />
			{preview.data && (
				<section className="preview" aria-label="Preview">
					<Prose html={preview.data.html} />
				</section>
			)}
		</div>
	);
}

export default function Editor({ loaderData, actionData, params }: Route.ComponentProps) {
	const { type, posting, projects, images, today } = loaderData;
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
						<Field label="Finished" name="endedAt" type="date" defaultValue={day(posting?.endedAt)} error={errors.endedAt} hint="Leave empty while you are still working on it." />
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
							error={errors.publishedAt}
							hint="Use the original date for older posts. A future date hides the post until then."
						/>
					</>
				)}
				<Field label="Cover picture" name="imageId" error={errors.imageId}>
					<select id="imageId" name="imageId" defaultValue={posting?.imageId ?? ""}>
						<option value="">None</option>
						{images.map((image) => (
							<option key={image.id} value={image.id}>
								{image.alt || `Image ${image.id}`}
							</option>
						))}
					</select>
				</Field>
				<label className="check">
					<input type="checkbox" name="published" defaultChecked={posting?.published} /> Published
				</label>
				<Button disabled={busy}>
					Save
				</Button>
				<Notice result={actionData as FormResult | undefined} />
			</Form>
		</Grid>
	);
}
