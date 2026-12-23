export type Image = { id: number; alt: string; width: number; height: number };
export type Repo = { url: string; pushedAt: string; language: string | null; stars: number };

export type Project = {
	id: number;
	slug: string;
	title: string;
	description: string;
	tech: string[];
	repo: string | null;
	demoUrl: string | null;
	startedAt: string;
	endedAt: string | null;
	image: Image | null;
	github: Repo | null;
};
