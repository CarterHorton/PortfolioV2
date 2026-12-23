import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "./index.css";
import { useEffect, useRef } from "react";
import { isRouteErrorResponse, Link, Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation } from "react-router";
import type { Route } from "./+types/root";
import { Footer } from "./components/footer";
import { Grid } from "./components/grid";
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

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
	const known = isRouteErrorResponse(error);
	const missing = known && error.status === 404;
	return (
		<Shell>
			<title>{missing ? "Page not found" : "Something went wrong"}</title>
			<Grid>
				<PageTitle title={missing ? "Page not found" : "Something went wrong"} path={[{ label: missing ? "404" : "error" }]} />
				<div className="prose-block">
					<p>
						{missing
							? "There is nothing at this address. It may have moved in the rebuild."
							: known && typeof error.data === "string" && error.data
								? error.data
								: "This page hit an unexpected problem. Please try again."}
					</p>
					<Link className="button" to="/">
						Go to the home page
					</Link>
				</div>
			</Grid>
		</Shell>
	);
}
