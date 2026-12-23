import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "./index.css";
import { useEffect, useRef } from "react";
import { isRouteErrorResponse, Link, Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation } from "react-router";
import { Button } from "@/components/ui/button";
import type { Route } from "./+types/root";
import { Footer } from "./components/footer";
import { Grid, Panel } from "./components/grid";
import { Header } from "./components/header/header";
import { PageTransition } from "./components/page-transition";
import { PageTitle } from "./components/page-title";
import { recordView } from "./lib/api.server";
import { nonceContext } from "./lib/nonce";
import { newNonce, securityHeaders } from "./lib/security.server";
import { holdUntilCovered, setShownPath } from "./lib/transition";

export const middleware: Route.MiddlewareFunction[] = [
	async ({ request, context }, next) => {
		const nonce = newNonce();
		context.set(nonceContext, nonce);
		const response = await next();
		for (const [name, value] of Object.entries(securityHeaders(nonce))) response.headers.set(name, value);
		const path = new URL(request.url).pathname.replace(/\.data$/, "").replace(/^\/_$/, "/");
		const isPage = /text\/(html|x-script)/.test(response.headers.get("Content-Type") ?? "") || path.startsWith("/llms");
		if (request.method === "GET" && response.ok && isPage && !path.startsWith("/admin")) void recordView(path, request);
		return response;
	},
];

export const clientMiddleware: Route.ClientMiddlewareFunction[] = [holdUntilCovered];

export function Layout({ children }: { children: React.ReactNode }) {
	return (
		<html lang="en">
			<head>
				<meta charSet="utf-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1" />
				<meta name="color-scheme" content="light dark" />
				<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
				<Meta />
				<Links />
			</head>
			<body>
				{children}
				<div className="grid-lines" aria-hidden="true" />
				<ScrollRestoration />
				<Scripts />
			</body>
		</html>
	);
}

function Shell({ children }: { children: React.ReactNode }) {
	const { pathname } = useLocation();
	const main = useRef<HTMLElement>(null);
	const firstPath = useRef(pathname);

	useEffect(() => {
		setShownPath(pathname);
		if (firstPath.current !== pathname) main.current?.focus({ preventScroll: true });
		firstPath.current = pathname;
	}, [pathname]);

	return (
		<>
			<a className="skip-link" href="#main">
				Skip to content
			</a>
			<Header />
			<main id="main" ref={main} tabIndex={-1}>
				{children}
			</main>
			<Footer />
			<PageTransition />
		</>
	);
}

export default function Root() {
	return (
		<Shell>
			<Outlet />
		</Shell>
	);
}

const problems = {
	missing: { title: "Page not found", path: "404", text: "There is nothing at this address. It may have moved in the rebuild." },
	offline: {
		title: "This part is offline",
		path: "offline",
		text: "The server that stores my projects, articles and email list is not answering. It usually comes back within a few minutes.",
	},
	broken: { title: "Something went wrong", path: "error", text: "This page hit an unexpected problem. Please try again." },
};

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
	const status = isRouteErrorResponse(error) ? error.status : 500;
	const problem = status === 404 || status === 400 ? problems.missing : status === 503 ? problems.offline : problems.broken;
	return (
		<Shell>
			<title>{problem.title}</title>
			<Grid>
				<PageTitle title={problem.title} path={[{ label: problem.path }]} />
				<Panel lg={8}>
					<div className="prose-block">
						<p>{problem.text}</p>
						<Button asChild>
							<Link to="/">
								Go to the home page
							</Link>
						</Button>
					</div>
				</Panel>
			</Grid>
		</Shell>
	);
}
