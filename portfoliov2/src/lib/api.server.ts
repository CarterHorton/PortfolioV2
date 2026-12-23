import { data, redirect } from "react-router";
import type { FormResult } from "./types";

const API_URL = process.env.API_URL ?? "http://localhost:3000";

const PAGE_TIMEOUT_MS = 4000;
const FORM_TIMEOUT_MS = 30_000;
const RETRY_AFTER_MS = 5000;

class BackendOffline extends Error {}

type Options = { method?: string; body?: unknown };

let offlineUntil = 0;

/** After one failure, pages skip the backend for a few seconds so visitors are not all left waiting on it. */
export async function send(path: string, request: Request, { method = "GET", body }: Options = {}): Promise<Response> {
	const isPage = method === "GET";
	if (isPage && Date.now() < offlineUntil) throw new BackendOffline();

	const headers = new Headers();
	for (const name of ["cookie", "x-forwarded-for", "x-forwarded-proto"]) {
		const value = request.headers.get(name);
		if (value) headers.set(name, value);
	}
	const isForm = body instanceof FormData;
	if (body !== undefined && !isForm) headers.set("Content-Type", "application/json");

	const response = await fetch(API_URL + path, {
		method,
		headers,
		body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
		signal: AbortSignal.timeout(isPage ? PAGE_TIMEOUT_MS : FORM_TIMEOUT_MS),
	}).catch((error: Error) => {
		console.error(`The backend did not answer ${path}: ${error.message}`);
	});
	if (response && response.status !== 503) return response;
	if (isPage) offlineUntil = Date.now() + RETRY_AFTER_MS;
	throw new BackendOffline();
}

async function read<T>(response: Response): Promise<T> {
	if (response.status === 401) throw redirect("/admin/login");
	if (!response.ok) {
		const { error } = await response.json();
		throw data(error, { status: response.status });
	}
	return response.json();
}

export async function load<T>(path: string, request: Request): Promise<T> {
	const response = await send(path, request).catch(() => {
		throw data(null, { status: 503 });
	});
	return read(response);
}

export async function loadIfOnline<T>(path: string, request: Request): Promise<T | null> {
	const response = await send(path, request).catch(() => null);
	return response && read(response);
}

export async function submit(path: string, request: Request, options: Options): Promise<FormResult> {
	const response = await send(path, request, options).catch(() => null);
	if (!response) return { error: "The server is not answering right now. Nothing was lost; please try again in a minute." };
	if (response.status === 401 && path.startsWith("/api/admin/") && path !== "/api/admin/login") throw redirect("/admin/login");
	if (response.status === 204) return { ok: true };
	const body = await response.json();
	return response.ok ? { ok: true, ...body } : body;
}

export async function recordView(path: string, request: Request): Promise<void> {
	if (Date.now() < offlineUntil) return;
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
