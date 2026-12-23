import type { MetaDescriptor } from "react-router";
import { profile, SITE_URL } from "./profile";
import type { Image } from "./types";

type Page = { title?: string; description: string; path: string; image?: Image | null; type?: "website" | "article"; jsonLd?: object };

export function seo({ title, description, path, image, type = "website", jsonLd }: Page): MetaDescriptor[] {
	const fullTitle = title ? `${title} | ${profile.name}` : `${profile.name} | ${profile.role}`;
	const url = SITE_URL + path;
	return [
		{ title: fullTitle },
		{ name: "description", content: description },
		{ tagName: "link", rel: "canonical", href: url },
		{ property: "og:title", content: fullTitle },
		{ property: "og:description", content: description },
		{ property: "og:url", content: url },
		{ property: "og:type", content: type },
		...(image ? [{ property: "og:image", content: `${SITE_URL}/api/images/${image.id}` }] : []),
		...(jsonLd ? [{ "script:ld+json": { "@context": "https://schema.org", ...jsonLd } }] : []),
	];
}

export const privatePage = (title: string): MetaDescriptor[] => [
	{ title: `${title} | ${profile.name}` },
	{ name: "robots", content: "noindex" },
];

export const person = {
	"@type": "Person",
	name: profile.name,
	url: SITE_URL,
	email: `mailto:${profile.email}`,
	jobTitle: "Software Developer",
	description: profile.role,
	affiliation: { "@type": "CollegeOrUniversity", name: profile.school },
	sameAs: [profile.github],
	knowsAbout: [...new Set(profile.skills.flatMap((skill) => [skill.name, ...skill.tools]))],
};

export const posting = (type: "BlogPosting" | "Article", post: { title: string; description: string; publishedAt: string; updatedAt?: string }) => ({
	"@type": type,
	headline: post.title,
	description: post.description,
	datePublished: post.publishedAt,
	dateModified: post.updatedAt ?? post.publishedAt,
	author: { "@type": "Person", name: profile.name, url: SITE_URL },
});
