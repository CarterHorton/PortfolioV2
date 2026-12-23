import { randomBytes } from "node:crypto";

export const newNonce = () => randomBytes(16).toString("base64");

export function securityHeaders(nonce: string): Record<string, string> {
	const policy = [
		"default-src 'self'",
		`script-src 'self' 'nonce-${nonce}'`,
		"style-src 'self' 'unsafe-inline'",
		"img-src 'self' https: data:",
		"font-src 'self' data:",
		"object-src 'none'",
		"base-uri 'none'",
		"form-action 'self'",
		"frame-ancestors 'none'",
	];
	return {
		"X-Content-Type-Options": "nosniff",
		"X-Frame-Options": "DENY",
		"Referrer-Policy": "strict-origin-when-cross-origin",
		...(import.meta.env.PROD && { "Content-Security-Policy": policy.join("; ") }),
	};
}
