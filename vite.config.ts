import { createHash } from "node:crypto"
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join, relative, resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"

// Refreshed every day: fetched from the network, not part of the offline bundle or its version.
const DATA = ["videos.json", "podcasts.json"]
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://i.ytimg.com; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; frame-src https://www.youtube-nocookie.com; object-src 'none'; base-uri 'self'; form-action 'none'"

// Fills the service worker's file list after the build, so the app works offline from the first visit.
function offline(): Plugin {
  return {
    name: "pasado-offline",
    apply: "build",
    // Only our own files may run or load; a dev server needs inline scripts, so the policy is build-only.
    transformIndexHtml: html => html.replace("<head>", `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />\n    <meta name="referrer" content="no-referrer" />`),
    closeBundle() {
      const dist = resolve(import.meta.dirname, "dist")
      const walk = (dir: string): string[] =>
        readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))
      const files = walk(dist).map(f => relative(dist, f).split("\\").join("/")).filter(f => f !== "sw.js" && !f.endsWith(".map") && !DATA.includes(f))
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
