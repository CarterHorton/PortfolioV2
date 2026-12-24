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

type PostingCardProps = { to: string; title: string; description: string; image?: Image | null; bare?: boolean; children?: React.ReactNode };

function PostingCard({ to, title, description, image, bare = false, children }: PostingCardProps) {
	const card = (
		<Card>
			{image && (
				<CardContent>
					<Picture image={image} />
				</CardContent>
			)}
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

export function ProjectCard({ project, now, bare }: { project: Project; now: number; bare?: boolean }) {
	const worked = [project.github?.pushedAt, project.latestJournalAt].filter((date) => date != null).sort().at(-1);
	return (
		<PostingCard to={`/projects/${project.slug}`} title={project.title} description={project.description} image={project.image} bare={bare}>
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

export function ArticleCard({ article, bare }: { article: ArticleSummary; bare?: boolean }) {
	return (
		<PostingCard to={`/articles/${article.slug}`} title={article.title} description={article.description} image={article.image} bare={bare}>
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
