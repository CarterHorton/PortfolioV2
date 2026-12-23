import { loadIfOnline } from "./api.server";
import { profile, SITE_URL } from "./profile";
import type { ArticleSummary, Project } from "./types";

const empty = (list: unknown[] | null) => (list ? "None published yet." : "Temporarily unavailable. Please check again later.");

export async function overview(request: Request) {
	const [projects, articles] = await Promise.all([
		loadIfOnline<Project[]>("/api/projects", request),
		loadIfOnline<ArticleSummary[]>("/api/articles", request),
	]);
	const skills = profile.skills.map((skill) => `- ${skill.name}: ${skill.summary} Tools: ${skill.tools.join(", ")}.`);
	const projectLines = (projects ?? []).map((project) => {
		const status = project.endedAt ? "finished" : "in progress";
		const tech = project.tech.length ? ` Built with ${project.tech.join(", ")}.` : "";
		return `- [${project.title}](${SITE_URL}/projects/${project.slug}): ${project.description} Status: ${status}.${tech}`;
	});
	const articleLines = (articles ?? []).map((article) => `- [${article.title}](${SITE_URL}/articles/${article.slug}): ${article.description}`);
	const text = `# ${profile.name}

> ${profile.role} at ${profile.school}. ${profile.intro}

${profile.about.join("\n\n")}

## Hiring and contact

- [Hire me](${SITE_URL}/hire): skills, recent projects and GitHub activity
- Email: ${profile.email}
- GitHub: ${profile.github}

## Skills

${skills.join("\n")}

## Projects

${projectLines.join("\n") || empty(projects)}

## Articles

${articleLines.join("\n") || empty(articles)}
`;
	return { text, articles: articles ?? [] };
}

export const plainText = (text: string) => new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
