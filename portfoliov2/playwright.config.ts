import { defineConfig, devices } from "@playwright/test";

const webkitServer = process.env.WEBKIT_SERVER;
const connectOptions = webkitServer ? { wsEndpoint: webkitServer } : undefined;

export default defineConfig({
	testDir: "tests",
	globalSetup: "./tests/seed.ts",
	fullyParallel: true,
	workers: 4,
	timeout: 45_000,
	reporter: "list",
	use: {
		baseURL: process.env.SITE ?? "http://localhost:8090",
		trace: "retain-on-failure",
		// Each worker counts as a different visitor, or together they would hit the rate limit.
		extraHTTPHeaders: { "CF-Connecting-IP": `192.0.2.${process.env.TEST_WORKER_INDEX ?? 250}` },
	},
	testIgnore: "offline.spec.ts",
	projects: [
		{ name: "chromium", use: devices["Desktop Chrome"] },
		{ name: "firefox", use: devices["Desktop Firefox"] },
		{ name: "webkit", use: { ...devices["Desktop Safari"], connectOptions } },
		{ name: "iphone", use: { ...devices["iPhone 15"], connectOptions } },
		{
			name: "offline",
			testIgnore: [],
			testMatch: "offline.spec.ts",
			fullyParallel: false,
			dependencies: ["chromium", "firefox", "webkit", "iphone"],
			use: devices["Desktop Chrome"],
		},
	],
});
