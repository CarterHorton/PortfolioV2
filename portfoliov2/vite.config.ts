import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import babel from "@rolldown/plugin-babel";
import { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	resolve: { tsconfigPaths: true },
	plugins: [tailwindcss(), reactRouter(), babel({ presets: [reactCompilerPreset()] })],
	server: { proxy: { "/api": process.env.API_URL ?? "http://localhost:3000" } },
});
