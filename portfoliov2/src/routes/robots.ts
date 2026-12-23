import { SITE_URL } from "../lib/profile";

export const loader = () =>
	new Response(
		`User-agent: *
Allow: /
Disallow: /admin
Disallow: /subscribe/confirm
Disallow: /unsubscribe

Sitemap: ${SITE_URL}/sitemap.xml
`,
		{ headers: { "Content-Type": "text/plain; charset=utf-8" } },
	);
