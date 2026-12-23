export type Image = { id: number; alt: string; width: number; height: number };
export type Repo = { url: string; pushedAt: string; language: string | null; stars: number };

export type JournalSummary = {
	id: number;
	slug: string;
	title: string;
	description: string;
	publishedAt: string;
	image: Image | null;
};
export type ListedJournal = JournalSummary & { projectSlug: string; projectTitle: string };
export type Journal = ListedJournal & { body: string };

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
	journalCount: number;
	latestJournalAt: string | null;
	github: Repo | null;
};
export type ProjectWithJournals = Project & { journals: JournalSummary[] };

export type ArticleSummary = JournalSummary;
export type Article = ArticleSummary & { body: string; updatedAt: string };

export type Activity = {
	source: "contributions" | "public-events";
	total: number;
	days: { date: string; count: number }[];
};
export type GitHubSummary = {
	username: string;
	profileUrl: string;
	recent: (Repo & { name: string })[];
	activity: Activity | null;
};

export type FormResult = { error?: string; fields?: Record<string, string>; ok?: boolean; message?: string };
