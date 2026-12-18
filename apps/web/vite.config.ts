import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import initModuleAlias, { addAlias } from "module-alias";
import { nitro } from "nitro/vite";
import { execFile as execFileRaw } from "node:child_process";
import fsp from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { uniwind } from "uniwind/vite";
import { defineConfig } from "vite";
import { analyzer } from "vite-bundle-analyzer";
import commonjs from "vite-plugin-commonjs";
import vitePluginInspect from "vite-plugin-inspect";
import vitePluginReactNativeWeb from "vite-plugin-react-native-web";

// oxlint-disable-next-line typescript/strict-void-return
const execFile = promisify(execFileRaw);
const gitRevResult = await execFile("git", ["rev-parse", "--short", "HEAD"], {
	encoding: "utf8",
});
const commitSha = gitRevResult.stdout.trim();

// This is the only way I found to make SSR render with `react-native-web` so far
initModuleAlias();
addAlias("react-native", "react-native-web");

const optimizedDeps = [
	"react-native-web",
	"expo-modules-core",
	"react-native-safe-area-context",
	"react-native-reanimated",
	"react-native-worklets",
];

const rootDir = path.resolve(import.meta.dirname, "../..");

const webDir = path.join(rootDir, "apps/web");

// RNW 0.22 uses explicit .js imports. Route its stylesheet through
// Uniwind's CSS layer and resolve Uniwind's import of the original.
const rnwStyleSheet =
	"react-native-web/dist/exports/StyleSheet/dom/createOrderedCSSStyleSheet";
const styleSheetAliases = {
	"./createOrderedCSSStyleSheet.js":
		"uniwind/components/createOrderedCSSStyleSheet",
	[rnwStyleSheet]: `${rnwStyleSheet}.js`,
};

const config = defineConfig(({ mode }) => ({
	root: rootDir,
	publicDir: path.join(webDir, "public"),
	build: {
		sourcemap: mode === "test",
	},
	optimizeDeps: {
		rolldownOptions: { resolve: { alias: styleSheetAliases } },
	},
	resolve: {
		alias: styleSheetAliases,
		extensions: [
			// Prioritizing .ts(x) over .js(x) to keep proper imports
			".web.tsx",
			".tsx",
			".web.mts",
			".mts",
			".web.ts",
			".ts",
			".web.jsx",
			".jsx",
			".web.mjs",
			".mjs",
			".web.js",
			".js",
			".json",
		],
		tsconfigPaths: true,
	},
	define: {
		"import.meta.env.VITE_COMMIT_SHA": JSON.stringify(
			mode === "test" ? "<test>" : commitSha,
		),
	},
	plugins: [
		devtools(),
		vitePluginInspect(),
		vitePluginReactNativeWeb(),
		tailwindcss(),
		{
			...uniwind({
				cssEntryFile: path.join(webDir, "src/app.css"),
				dtsFile: path.join(rootDir, "packages/app/uniwind-types.d.ts"),
			}),
			// The JS transform only registers extra themes and drops source maps.
			// We use the built-in light and dark themes.
			transform: undefined,
		},
		tanstackStart({
			srcDirectory: "./apps/web/src/",
			client: { entry: "./entry/client.tsx" },
			server: { entry: "./entry/server.tsx" },
			router: {
				entry: "./entry/router.tsx",
				generatedRouteTree: "./entry/routeTree.gen.ts",
				routesDirectory: "./pages/",
				routeFileIgnorePattern: "test.",
			},
		}),
		nitro({
			preset: mode === "test" ? "node-server" : "bun",
			sourcemap: mode === "test",
			buildDir:
				mode === "test" ? path.join(webDir, ".output/.nitro") : undefined,
			experimental: mode === "test" ? { sourcemapMinify: false } : undefined,
			output: { dir: path.join(webDir, ".output") },
			publicAssets: [{ dir: path.join(webDir, "public"), maxAge: 0 }],
		}),
		{
			name: "nitro-dependencies",
			applyToEnvironment: ({ name }) => name === "nitro",
			onLog(level, log) {
				// The SSR bundle doesn't use React Server Component boundaries.
				if (
					level === "warn" &&
					log.code === "MODULE_LEVEL_DIRECTIVE" &&
					log.id?.includes("/node_modules/") &&
					log.message.includes('"use client"')
				) {
					return false;
				}
			},
			outputOptions({ codeSplitting }) {
				// Nitro groups dependencies by package using a function.
				if (typeof codeSplitting === "object") {
					const group = codeSplitting.groups?.[0];
					if (typeof group?.name === "function") {
						group.debugName ??= "dependencies";
					}
				}
			},
		},
		viteReact({
			compiler: true,
		}),
		commonjs({
			filter: (id) =>
				optimizedDeps.some((dep) => id.includes(`node_modules/${dep}/`)),
		}),
		// `vite-plugin-react-native-web` unconditionally does
		// `define: { global: "self" }`, which is only correct in a browser.
		// Since the server bundle now goes through the very same Vite
		// pipeline, that rewrite also hits node-only dependencies (e.g.
		// `thread-stream` doing `global.FinalizationRegistry`) and they blow
		// up at runtime with `self is not defined`.
		{
			name: "server-global-define",
			configEnvironment: (name) =>
				name === "client" ? undefined : { define: { global: "globalThis" } },
		},
		// `pg` lazily requires `pg-cloudflare`, which imports a Cloudflare
		// Workers-only builtin that has no counterpart on node
		{
			name: "stub-cloudflare-sockets",
			resolveId: (id) =>
				id === "cloudflare:sockets" ? "\0cloudflare:sockets" : undefined,
			load: (id) =>
				id === "\0cloudflare:sockets"
					? `export const connect = () => { throw new Error("'cloudflare:sockets' is not available outside Cloudflare Workers"); };`
					: undefined,
		},
		{
			...analyzer({
				analyzerMode: "json",
				enabled: Boolean(process.env.ANALYZE_BUNDLE),
			}),
			// CI only consumes the client report. Analyzing SSR and Nitro writes two extra HTML reports.
			applyToEnvironment: ({ name }) => name === "client",
		},
	],
	ssr: {
		noExternal: optimizedDeps,
	},
	server: {
		port: Number(process.env.PORT) || 3000,
	},
}));

// We need this to place stats.json
await fsp.mkdir(path.resolve(rootDir, "dist")).catch((error) => {
	if (
		typeof error === "object" &&
		error &&
		"code" in error &&
		error.code === "EEXIST"
	) {
		return;
	}
	throw error;
});

export default config;
