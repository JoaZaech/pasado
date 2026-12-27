import { lazy, StrictMode, Suspense } from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import { Gate } from "@/components/app/gate"
import { ThemeProvider } from "@/components/theme-provider.tsx"
import { Toaster } from "@/components/ui/sonner"

// After a deploy the old chunk is gone: reload once to get the new version, never in a loop.
const App = lazy(() => import("./App.tsx").then(
  m => { sessionStorage.removeItem("pasado.reloaded"); return m },
  e => {
    if (sessionStorage.getItem("pasado.reloaded")) throw e
    sessionStorage.setItem("pasado.reloaded", "1"); location.reload()
    return new Promise<never>(() => {})
  },
))

// GitHub Pages cannot send a frame-ancestors header, so refuse to run inside someone else's frame (clickjacking).
if (window.top !== window.self) document.body.textContent = "Pasado läuft nicht in einem eingebetteten Fenster."
else createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <Gate>
        <Suspense>
          <App />
        </Suspense>
      </Gate>
      <Toaster position="top-center" />
    </ThemeProvider>
  </StrictMode>
)

if ("serviceWorker" in navigator && import.meta.env.PROD) navigator.serviceWorker.register("sw.js").catch(() => {}) // offline is optional
