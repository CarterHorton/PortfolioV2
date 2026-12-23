import { reactRouter } from "@react-router/dev/vite";
import babel from "@rolldown/plugin-babel";
import { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [reactRouter(), babel({ presets: [reactCompilerPreset()] })],
	server: { proxy: { "/api": process.env.API_URL ?? "http://localhost:3000" } },
});
