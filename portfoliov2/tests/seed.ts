import { request } from "@playwright/test";

export const admin = { username: "e2e-admin", password: "e2e-only-password" };

export default async function seed() {
	const api = await request.newContext({ baseURL: process.env.SITE ?? "http://localhost:8090" });
	const login = await api.post("/api/admin/login", { data: admin });
	if (!login.ok()) throw new Error("Run tests/stack.sh first; it creates the test admin.");
	const existing = await (await api.get("/api/projects")).json();
	if (existing.length > 0) return;

	const picture = await api.post("/api/admin/images", {
		multipart: {
			alt: "A green square",
			image: {
				name: "square.png",
				mimeType: "image/png",
				buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAoAAAAFoCAMAAADw7LpjAAAAA1BMVEUzyn9w+DV6AAAACXBIWXMAAAPoAAAD6AG1e1JrAAAA90lEQVR4nO3BMQEAAADCoPVPbQsvoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACgmwGFlQABfovaQQAAAABJRU5ErkJggg==", "base64"),
			},
		},
	});
	if (!picture.ok()) throw new Error(`Seed picture refused: ${await picture.text()}`);
	const { id: imageId } = await picture.json();
	const create = async (path: string, data: object) => {
		const response = await api.post(`/api/admin/${path}`, { data: { published: true, ...data } });
		if (!response.ok()) throw new Error(`Seeding ${path} failed: ${await response.text()}`);
		return response.json();
	};
	const project = await create("projects", {
		title: "Portfolio rebuild",
		description: "Rewriting my old Angular site with a cleaner look and a new backend.",
		tech: ["React", "PostgreSQL"],
		repo: "CarterHorton/portfolio",
		startedAt: "2026-11-20",
	});
	await create("projects", { title: "Old site", description: "The first version, built with Angular.", startedAt: "2025-08-01", endedAt: "2026-11-01" });
	await create("projects", { title: "Garage sensor", description: "Tells me when I left the garage open.", startedAt: "2026-02-01" });
	await create("journals", { projectId: project.id, title: "Choosing colors", description: "Leaving green on black behind.", body: "Picked a **palette**.", publishedAt: "2026-11-21" });
	await create("journals", { projectId: project.id, title: "Database design", description: "Tables for projects and journals.", body: "Wrote some `SQL`.", publishedAt: "2026-12-02" });
	await create("articles", {
		title: "Hosting at home",
		description: "What it takes to serve a website from a desktop in the corner.",
		publishedAt: "2026-12-10",
		body: `## The setup\n\nOne desktop and a tunnel.\n\n\`\`\`ts\nconst port: number = 8080;\n\`\`\`\n\n![A green square](/api/images/${imageId})\n\n<script>window.hacked = true</script>\n\n| Part | Job |\n| :--- | ---: |\n| \`postgres\` | Keeps every project, journal and article, along with the people who asked for emails |\n| \`nginx\` | Sends each request to the website or to the API |\n\n- [x] Buy the desktop\n- [ ] Add a backup`,
	});
	await create("articles", { title: "Unfinished thoughts", description: "Not ready.", body: "Draft", published: false });
	await api.dispose();
}
