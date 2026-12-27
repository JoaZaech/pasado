import { useState, type ReactNode } from "react"
import { LockIcon } from "lucide-react"

import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"

// SHA-256 of "pasado:" + the four-digit code.
// shortcut: a courtesy lock only. The check runs in the browser and the files are public, so it stops
// casual visitors, not anyone who looks at the code. Real protection needs a server that checks the code
// before it serves the files (see README, "Zugangsschutz").
const HASH = "66afdde6f17ab220a03ba0e5ccc7efa872a1d940db486ba2f863e397f989e809"
const KEY = "pasado.unlock"

async function sha(code: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("pasado:" + code))
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("")
}
const remembered = () => { try { return localStorage.getItem(KEY) === HASH } catch { return false } }

export function Gate({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(remembered)
  const [code, setCode] = useState("")
  const [error, setError] = useState("")

  if (open) return children

  async function check(value: string) {
    try {
      if ((await sha(value)) !== HASH) { setCode(""); setError("Der Code stimmt nicht."); return }
    } catch { setCode(""); setError("Dieser Browser kann den Code nicht prüfen."); return }
    try { localStorage.setItem(KEY, HASH) } catch { /* storage blocked: open for this visit only */ }
    setOpen(true)
  }

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-md flex-col items-center justify-center gap-6 px-6 text-center">
      <LockIcon className="size-10 text-primary" />
      <h1 className="font-heading text-2xl font-semibold tracking-tight">Pasado</h1>
      <Field className="items-center" data-invalid={!!error || undefined}>
        <FieldLabel htmlFor="code">Code eingeben</FieldLabel>
        <InputOTP
          id="code" maxLength={4} autoFocus inputMode="numeric" pattern="[0-9]*" value={code}
          aria-invalid={!!error || undefined} aria-describedby="code-msg"
          onChange={v => { setCode(v); if (v) setError("") }} onComplete={check}
        >
          <InputOTPGroup>
            {[0, 1, 2, 3].map(i => <InputOTPSlot key={i} index={i} className="size-12 text-xl" />)}
          </InputOTPGroup>
        </InputOTP>
        {error
          ? <FieldError id="code-msg">{error}</FieldError>
          : <FieldDescription id="code-msg">Vier Ziffern. Du musst ihn auf diesem Gerät nur einmal eingeben.</FieldDescription>}
      </Field>
    </main>
  )
}
