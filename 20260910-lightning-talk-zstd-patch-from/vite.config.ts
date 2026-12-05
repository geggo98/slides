import { defineConfig, type Plugin } from "vite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

// Slidev only merges a vite.config from each deck's own directory (roots =
// theme + addons + userRoot), never the workspace root — so every deck that
// wants the `@shared` runtime alias needs this file. It mirrors the editor
// alias in tsconfig.json so `import … from "@shared/components/…"` works at
// build/dev time instead of brittle "../../../shared/…" paths. The shared dir
// is one level up from this deck. Array form matches Slidev's own alias config
// so vite's mergeConfig concatenates rather than clobbers. Das Lightning-
// Theme bringt denselben Alias mit; der doppelte Eintrag ist harmlos, und die
// Datei bleibt wegen optimizeDeps unten trotzdem nötig.
const shared = resolve(dirname(fileURLToPath(import.meta.url)), "../shared");

// `@bokuweb/zstd-wasm` ships `.js.map` files whose `sources` are not in the
// package, so serving it from source makes Vite print one "Sourcemap for …
// points to missing source files" warning per module. This plugin loads those
// modules itself and drops the `sourceMappingURL` comment, so Vite never reads
// the map. Checked on the dev server only; the build was not tested.
const dropBrokenSourcemaps: Plugin = {
  name: "drop-broken-sourcemaps-zstd-wasm",
  enforce: "pre",
  load(id) {
    const file = id.split("?")[0] ?? id;
    if (
      !file.includes("/node_modules/@bokuweb/zstd-wasm/") ||
      !file.endsWith(".js")
    ) {
      return null;
    }
    return readFileSync(file, "utf8").replace(
      /^\/\/# sourceMappingURL=.*$/m,
      "",
    );
  },
};

export default defineConfig({
  plugins: [dropBrokenSourcemaps],
  resolve: {
    alias: [{ find: "@shared", replacement: shared }],
  },
  // `@bokuweb/zstd-wasm` resolves its binary with `new URL("./zstd.wasm",
  // import.meta.url)`. Vite's dependency pre-bundling rewrites that URL into
  // the .vite/deps cache, where the file does not exist (vitejs/vite#8427), so
  // the module is excluded and served from source. The binary itself is loaded
  // from public/ via an explicit path — see components/lib/zstdRuntime.ts.
  optimizeDeps: {
    exclude: ["@bokuweb/zstd-wasm"],
  },
});
