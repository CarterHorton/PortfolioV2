import { ArrowRightIcon } from "lucide-react";
import { Link } from "react-router";
import type { ArticleSummary, Image, JournalSummary, Project } from "../lib/types";
import { formatAge, formatDate } from "../lib/format";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Cell } from "./grid";

export function Picture({ image, eager = false }: { image: Image; eager?: boolean }) {
	return (
		<img
			className="picture"
			src={`/api/images/${image.id}`}
			alt={image.alt}
			width={image.width}
			height={image.height}
			loading={eager ? "eager" : "lazy"}
		/>
	);
}

/** The title decides where the stripe sits, so a posting always keeps the same cover. */
function Cover({ title }: { title: string }) {
	const sum = [...title].reduce((total, letter) => total + letter.charCodeAt(0), 0);
	return <div className="cover" aria-hidden="true" style={{ "--stripe": `${20 + (sum % 50)}%` } as React.CSSProperties} />;
}

type PostingCardProps = { to: string; title: string; description: string; image: Image | null; plain?: boolean; bare?: boolean; children?: React.ReactNode };

function PostingCard({ to, title, description, image, plain = false, bare = false, children }: PostingCardProps) {
	const card = (
		<Card>
			{!plain && <CardContent>{image ? <Picture image={image} /> : <Cover title={title} />}</CardContent>}
			<CardHeader>
				<CardTitle className="flex justify-between gap-4">
					<h3>
						<Link to={to}>{title}</Link>
					</h3>
					<ArrowRightIcon aria-hidden="true" className="card-arrow size-5 shrink-0 text-link" />
				</CardTitle>
				{description && <CardDescription>{description}</CardDescription>}
			</CardHeader>
			<CardFooter>{children}</CardFooter>
		</Card>
	);
	return bare ? (
		card
	) : (
		<Cell sm={4} md={4} lg={4}>
			{card}
		</Cell>
	);
}

export function ProjectCard({ project, now, plain, bare }: { project: Project; now: number; plain?: boolean; bare?: boolean }) {
	const worked = [project.github?.pushedAt, project.latestJournalAt].filter((date) => date != null).sort().at(-1);
	return (
		<PostingCard to={`/projects/${project.slug}`} title={project.title} description={project.description} image={project.image} plain={plain} bare={bare}>
			<span>{project.endedAt ? `Finished ${formatDate(project.endedAt)}` : "In progress"}</span>
			{worked && !project.endedAt && <span>Worked on {formatAge(worked, now)}</span>}
			{project.journalCount > 0 && (
				<span>
					{project.journalCount} {project.journalCount === 1 ? "journal" : "journals"}
				</span>
			)}
		</PostingCard>
	);
}

export function ArticleCard({ article, plain, bare }: { article: ArticleSummary; plain?: boolean; bare?: boolean }) {
	return (
		<PostingCard to={`/articles/${article.slug}`} title={article.title} description={article.description} image={article.image} plain={plain} bare={bare}>
			<time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
		</PostingCard>
	);
}

export function JournalCard({ journal, projectSlug }: { journal: JournalSummary; projectSlug: string }) {
	return (
		<PostingCard
			to={`/projects/${projectSlug}/journals/${journal.slug}`}
			title={journal.title}
			description={journal.description}
			image={journal.image}
		>
			<time dateTime={journal.publishedAt}>{formatDate(journal.publishedAt)}</time>
		</PostingCard>
	);
}
