// Serves the built site. It replaces `react-router-serve` for one reason: it trusts
// the proxy in front of it (nginx, behind the Cloudflare tunnel), so a visit made over
// https is seen as https. Without that, React Router compares the browser's
// `https://` origin with an `http://` request address and rejects every form,
// including admin sign-in. The API sets the same `trust proxy` value.
import path from "node:path";
import url from "node:url";
import { createRequestHandler } from "@react-router/express";
import compression from "compression";
import express from "express";
import morgan from "morgan";

const here = path.dirname(url.fileURLToPath(import.meta.url));
const build = await import(url.pathToFileURL(path.join(here, "build/server/index.js")).href);
const client = path.join(here, "build/client");
const port = Number(process.env.PORT) || 3000;

const app = express();
app.disable("x-powered-by");
// Only addresses on this machine or a private network (the Docker network nginx is on)
// may say which protocol and host a visitor used.
app.set("trust proxy", "loopback, linklocal, uniquelocal");
app.use(compression());
app.use("/assets", express.static(path.join(client, "assets"), { immutable: true, maxAge: "1y" }));
app.use(express.static(client, { maxAge: "1h" }));
app.use(morgan("tiny"));
app.all("/{*splat}", createRequestHandler({ build, mode: process.env.NODE_ENV }));

const server = app.listen(port, () => console.log(`Site listening on port ${port}`));
for (const signal of ["SIGTERM", "SIGINT"]) {
	process.once(signal, () => server.close());
}
