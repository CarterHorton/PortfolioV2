import { PassThrough } from "node:stream";
import { createReadableStreamFromReadable } from "@react-router/node";
import { isbot } from "isbot";
import { renderToPipeableStream } from "react-dom/server";
import { type EntryContext, type RouterContextProvider, ServerRouter } from "react-router";
import { nonceContext } from "./lib/nonce";

const RENDER_TIMEOUT_MS = 6000;

export default function handleRequest(
	request: Request,
	status: number,
	headers: Headers,
	routerContext: EntryContext,
	loadContext: RouterContextProvider,
): Promise<Response> | Response {
	headers.set("Content-Type", "text/html; charset=utf-8");
	if (request.method === "HEAD") return new Response(null, { status, headers });

	const nonce = loadContext.get(nonceContext);
	const readyEvent = isbot(request.headers.get("user-agent")) ? "onAllReady" : "onShellReady";

	return new Promise((resolve, reject) => {
		const { pipe, abort } = renderToPipeableStream(<ServerRouter context={routerContext} url={request.url} nonce={nonce} />, {
			nonce,
			[readyEvent]() {
				const body = new PassThrough({
					final(done) {
						clearTimeout(timer);
						done();
					},
				});
				pipe(body);
				resolve(new Response(createReadableStreamFromReadable(body), { status, headers }));
			},
			onShellError: reject,
			onError: (error) => console.error(error),
		});
		const timer = setTimeout(abort, RENDER_TIMEOUT_MS);
	});
}
