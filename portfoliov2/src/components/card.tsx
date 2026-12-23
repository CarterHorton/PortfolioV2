import { Link } from "react-router";
import type { Image, Project } from "../lib/types";
import { formatAge, formatDate } from "../lib/format";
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

type CardProps = { to: string; title: string; description: string; image?: Image | null; bare?: boolean; children?: React.ReactNode };

export function Card({ to, title, description, image, bare = false, children }: CardProps) {
	const card = (
		<article className="card">
			{image && <Picture image={image} />}
			<h3>
				<Link to={to}>{title}</Link>
			</h3>
			{description && <p>{description}</p>}
			<div className="card-meta">{children}</div>
		</article>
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
	const worked = project.github?.pushedAt;
	return (
		<Card to={`/projects/${project.slug}`} title={project.title} description={project.description} image={project.image} bare={bare}>
			<span>{project.endedAt ? `Finished ${formatDate(project.endedAt)}` : "In progress"}</span>
			{worked && !project.endedAt && <span>Worked on {formatAge(worked, now)}</span>}
		</Card>
	);
}
