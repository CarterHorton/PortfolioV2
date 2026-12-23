import { redirect } from "react-router";

const moved: Record<string, string> = { "/about-me": "/hire", "/journals": "/projects" };

export function loader({ request }: { request: Request }) {
	return redirect(moved[new URL(request.url).pathname] ?? "/", 301);
}
