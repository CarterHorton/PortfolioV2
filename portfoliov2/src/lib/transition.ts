import type { ClientMiddlewareFunction } from "./middleware-types";

export const COVER_MS = 520;
const shown = { path: "" };

export const setShownPath = (path: string) => {
	shown.path = path;
};
export const animatesBetween = (from: string, to: string) => from !== to && !to.startsWith("/admin");

/** The old page must stay on screen until the falling background has covered it, however fast the new page loads. */
export const holdUntilCovered: ClientMiddlewareFunction = async ({ request }, next) => {
	const target = new URL(request.url).pathname;
	const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
	if (still || !animatesBetween(shown.path, target)) return next();
	const [result] = await Promise.all([next(), new Promise((resolve) => setTimeout(resolve, COVER_MS))]);
	return result;
};
