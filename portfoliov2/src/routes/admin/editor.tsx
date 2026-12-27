import { ImageIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { data, Form, redirect, useFetcher, useNavigation } from "react-router";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { CheckField, FormField, Notice } from "../../components/field";
import { FormattingBar } from "../../components/formatting-bar";
import { Grid, Panel } from "../../components/grid";
import { PageTitle } from "../../components/page-title";
import { Prose } from "../../components/prose";
import { load, submit } from "../../lib/api.server";
import { shortcut } from "../../lib/formatting-tools";
import { continueList, type Edit, type Format } from "../../lib/markdown-format";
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

	function apply({ from, to, text, start, end }: Edit) {
		const target = area.current!;
		target.focus();
		target.setSelectionRange(from, to);
		// Unlike setting the value, this keeps the browser's undo history.
		if (!document.execCommand("insertText", false, text)) {
			target.setRangeText(text);
			setBody(target.value);
		}
		target.setSelectionRange(start, end);
	}

	function format(change: Format) {
		const { value, selectionStart, selectionEnd } = area.current!;
		apply(change(value, selectionStart, selectionEnd));
	}

	function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
		if (event.nativeEvent.isComposing) return;
		const change = shortcut(event);
		if (change) {
			event.preventDefault();
			format(change);
		} else if (event.key === "Enter" && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
			const { value, selectionStart, selectionEnd } = event.currentTarget;
			const next = continueList(value, selectionStart, selectionEnd);
			if (!next) return;
			event.preventDefault();
			apply(next);
		}
	}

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
		<Field className="max-w-none">
			<FieldLabel htmlFor="body">Text (Markdown)</FieldLabel>
			<div className="w-full">
				<FormattingBar onFormat={format}>
					<Button asChild variant="ghost" size="icon-lg">
						<label title="Insert a picture">
							<ImageIcon aria-hidden="true" />
							<span className="sr-only">Insert a picture</span>
							<input
								type="file"
								className="sr-only"
								accept="image/jpeg,image/png,image/gif,image/webp"
								onChange={(event) => {
									const file = event.target.files?.[0];
									if (file) uploadPicture(file);
									event.target.value = "";
								}}
							/>
						</label>
					</Button>
				</FormattingBar>
				<Textarea
					id="body"
					name="body"
					className="min-h-96 rounded-t-none font-mono"
					ref={area}
					required
					value={body}
					onChange={(event) => setBody(event.target.value)}
					onKeyDown={onKeyDown}
				/>
			</div>
			{limit && (
				<FieldDescription className={body.trim().length > limit ? "text-destructive" : undefined}>
					{body.trim().length} of {limit} characters
				</FieldDescription>
			)}
			{error && <FieldError>{error}</FieldError>}
			<div className="actions">
				<Button asChild variant="outline">
					<label>
						Load a .md file
						<input
							type="file"
							className="sr-only"
							accept=".md,.markdown,text/markdown,text/plain"
							onChange={async (event) => {
								const file = event.target.files?.[0];
								if (file) setBody(await file.text());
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
		</Field>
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
			<Panel>
				<Form method="post" className="form-block wide stack" key={`${type}-${params.id}`}>
					{type === "journals" && (
						<FormField label="Project" name="projectId" error={errors.projectId}>
							<NativeSelect id="projectId" name="projectId" defaultValue={posting?.projectId} required>
								{projects.map((project) => (
									<NativeSelectOption key={project.id} value={project.id}>
										{project.title}
									</NativeSelectOption>
								))}
							</NativeSelect>
						</FormField>
					)}
					<FormField label="Title" name="title" defaultValue={posting?.title} error={errors.title} required maxLength={200} />
					<FormField label="Slug" name="slug" defaultValue={posting?.slug} error={errors.slug} hint="The end of the web address. Leave empty to make one from the title." />
					<FormField label="Description" name="description" error={errors.description}>
						<Textarea id="description" name="description" rows={3} defaultValue={posting?.description} required={type !== "journals"} />
					</FormField>
					{type === "projects" ? (
						<>
							<FormField label="Built with" name="tech" defaultValue={posting?.tech?.join(", ")} hint="Separate with commas." error={errors.tech} />
							<FormField label="GitHub repository" name="repo" defaultValue={posting?.repo ?? ""} placeholder="CarterHorton/portfolio" error={errors.repo} />
							<FormField label="Live link" name="demoUrl" type="url" defaultValue={posting?.demoUrl ?? ""} error={errors.demoUrl} />
							<FormField label="Started" name="startedAt" type="date" defaultValue={day(posting?.startedAt) ?? today} required error={errors.startedAt} />
							<FormField label="Finished" name="endedAt" type="date" defaultValue={day(posting?.endedAt)} error={errors.endedAt} hint="Leave empty while you are still working on it." />
						</>
					) : (
						<>
							<BodyEditor initial={posting?.body ?? ""} limit={type === "journals" ? JOURNAL_LIMIT : undefined} error={errors.body} />
							<FormField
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
					<FormField label="Cover picture" name="imageId" error={errors.imageId}>
						<NativeSelect id="imageId" name="imageId" defaultValue={posting?.imageId ?? ""}>
							<NativeSelectOption value="">None</NativeSelectOption>
							{images.map((image) => (
								<NativeSelectOption key={image.id} value={image.id}>
									{image.alt || `Image ${image.id}`}
								</NativeSelectOption>
							))}
						</NativeSelect>
					</FormField>
					<CheckField id="published" name="published" label="Published" defaultChecked={posting?.published} />
					<Button disabled={busy}>
						Save
					</Button>
					<Notice result={actionData as FormResult | undefined} />
				</Form>
			</Panel>
		</Grid>
	);
}
