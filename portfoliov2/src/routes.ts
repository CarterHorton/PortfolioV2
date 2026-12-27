import {
  type RouteConfig,
  index,
  layout,
  prefix,
  route,
} from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  ...prefix("projects", [
    index("routes/projects.tsx"),
    route(":slug", "routes/project.tsx"),
    route(":slug/journals/:journal", "routes/journal.tsx"),
  ]),
  ...prefix("articles", [
    index("routes/articles.tsx"),
    route(":slug", "routes/article.tsx"),
  ]),
  route("hire", "routes/hire.tsx"),
  route("subscribe", "routes/subscribe.tsx"),
  route("subscribe/confirm", "routes/confirm.tsx"),
  route("unsubscribe", "routes/unsubscribe.tsx"),
  route("robots.txt", "routes/robots.ts"),
  route("sitemap.xml", "routes/sitemap.ts"),
  route("llms.txt", "routes/llms.ts"),
  route("llms-full.txt", "routes/llms-full.ts"),
  route("about-me", "routes/moved.ts", { id: "moved-about" }),
  route("journals", "routes/moved.ts", { id: "moved-journals" }),
  route("admin/login", "routes/admin/login.tsx"),
  route("admin/logout", "routes/admin/logout.ts"),
  route("admin/images", "routes/admin/images.ts"),
  route("admin/preview", "routes/admin/preview.ts"),
  layout("routes/admin/layout.tsx", [
    route("admin", "routes/admin/statistics.tsx"),
    route("admin/postings", "routes/admin/postings.tsx"),
    route("admin/postings/:type/:id", "routes/admin/editor.tsx"),
    route("admin/users", "routes/admin/users.tsx"),
  ]),
  route("*", "routes/not-found.tsx"),
] satisfies RouteConfig;
