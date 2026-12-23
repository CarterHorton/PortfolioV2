import { type RouteConfig, index, prefix, route } from "@react-router/dev/routes";

export default [
	index("routes/home.tsx"),
	...prefix("projects", [
		index("routes/projects.tsx"),
		route(":slug", "routes/project.tsx"),
		route(":slug/journals/:journal", "routes/journal.tsx"),
	]),
	route("*", "routes/not-found.tsx"),
] satisfies RouteConfig;
