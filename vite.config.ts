import { createHash } from "node:crypto"
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join, relative, resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"

// Fills the service worker's file list after the build, so the app works offline from the first visit.
function offline(): Plugin {
  return {
    name: "pasado-offline",
    apply: "build",
    closeBundle() {
      const dist = resolve(import.meta.dirname, "dist")
      const walk = (dir: string): string[] =>
        readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))
      const files = walk(dist).map(f => relative(dist, f).split("\\").join("/")).filter(f => f !== "sw.js" && !f.endsWith(".map"))
      const hash = createHash("sha1")
      for (const f of files) hash.update(f).update(readFileSync(join(dist, f)))
      const list = ["./", ...files.filter(f => f !== "index.html").map(f => "./" + f)]
      const sw = join(dist, "sw.js")
      writeFileSync(sw, readFileSync(sw, "utf8").replace("__BUILD__", hash.digest("hex").slice(0, 10)).replace("__FILES__", JSON.stringify(list)))
    },
  }
}

// base "./": the app is served from a sub-path on GitHub Pages.
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), offline()],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
})
