import { data, redirect } from "react-router";
import type { FormResult } from "./types";

const API_URL = process.env.API_URL ?? "http://localhost:3000";

type Options = { method?: string; body?: unknown };

export function send(path: string, request: Request, { method = "GET", body }: Options = {}): Promise<Response> {
	const headers = new Headers();
	for (const name of ["cookie", "x-forwarded-for"]) {
		const value = request.headers.get(name);
		if (value) headers.set(name, value);
	}
	const isForm = body instanceof FormData;
	if (body !== undefined && !isForm) headers.set("Content-Type", "application/json");
	return fetch(API_URL + path, {
		method,
		headers,
		body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
		signal: AbortSignal.timeout(30_000),
	});
}

export async function load<T>(path: string, request: Request): Promise<T> {
	let response: Response;
	try {
		response = await send(path, request);
	} catch (error) {
		console.error(error);
		throw data("The server behind this page is not answering. Please try again in a minute.", { status: 503 });
	}
	if (response.status === 401) throw redirect("/admin/login");
	if (!response.ok) {
		const { error } = await response.json();
		throw data(error, { status: response.status });
	}
	return response.json();
}

export async function submit(path: string, request: Request, options: Options): Promise<FormResult> {
	const response = await send(path, request, options);
	if (response.status === 401 && path.startsWith("/api/admin/") && path !== "/api/admin/login") throw redirect("/admin/login");
	if (response.status === 204) return { ok: true };
	const body = await response.json();
	return response.ok ? { ok: true, ...body } : body;
}

export async function recordView(path: string, request: Request): Promise<void> {
	try {
		await fetch(`${API_URL}/internal/views`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				path: path.slice(0, 300),
				userAgent: (request.headers.get("user-agent") ?? "").slice(0, 1000),
				ip: (request.headers.get("x-forwarded-for") ?? "").slice(0, 100),
			}),
			signal: AbortSignal.timeout(3000),
		});
	} catch (error) {
		console.error("Could not record a page view", error);
	}
}
