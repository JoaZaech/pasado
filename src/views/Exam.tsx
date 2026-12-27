import { useEffect, useState } from "react"
import { CheckIcon, PlayIcon, SquareIcon } from "lucide-react"
import { Page, SectionTitle, SpeakButton, TopBar } from "@/components/app/common"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { E, actions } from "@/lib/engine"
import { cn } from "@/lib/utils"

// Exam practice in the format of DELE B1: a reading text with questions, a writing task and a speaking task
// per unit (content/exam/*.json, bundled into exam.json by tools/build.cjs).
type Exam = {
  read: { title: string; text: string; questions: { q: string; options: string[]; answer: number; why: string }[] }
  write: { task: string; points: string[]; words: string; model: string; check: string[] }
  speak: { task: string; points: string[]; phrases: { es: string; de: string }[]; model: string }
}
type Part = "r" | "w" | "s"
const PARTS: [Part, string][] = [["r", "Lesen"], ["w", "Schreiben"], ["s", "Sprechen"]]
export const examKey = (unit: number, part: Part) => `x:${unit}:${part}`
const big = "h-12 w-full text-base"
const words = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0)

export function ExamView() {
  const unit = E.param as number
  const [all, setAll] = useState<Record<string, Exam> | null | "error">(null)
  const [part, setPart] = useState<Part>("r")
  useEffect(() => {
    let live = true
    fetch("exam.json").then(r => (r.ok ? r.json() : Promise.reject())).then(d => { if (live) setAll(d) }, () => { if (live) setAll("error") })
    return () => { live = false }
  }, [])
  const x = all && all !== "error" ? all[unit] : null
  const done = (p: Part) => !!E.store.done[examKey(unit, p)]
  const finish = (p: Part) => { if (!E.store.done[examKey(unit, p)]) actions.toggleDone(examKey(unit, p)) }
  return (
    <>
      <TopBar title={`Prüfungstraining · Lektion ${unit}`} />
      <Page>
        {all === null ? <Spinner className="mx-auto mt-10 size-6" /> : !x ? (
          <Empty><EmptyHeader><EmptyTitle>Nicht geladen</EmptyTitle><EmptyDescription>Das Prüfungstraining für diese Lektion konnte nicht geladen werden.</EmptyDescription></EmptyHeader></Empty>
        ) : (
          <>
            <ToggleGroup variant="outline" spacing={0} className="w-full" aria-label="Prüfungsteil" value={[part]} onValueChange={v => v[0] && setPart(v[0] as Part)}>
              {PARTS.map(([p, label]) => (
                <ToggleGroupItem key={p} value={p} data-part={p} className="h-11 flex-1">{done(p) && <CheckIcon data-icon="inline-start" />}{label}</ToggleGroupItem>
              ))}
            </ToggleGroup>
            {part === "r" && <Reading key={unit} x={x.read} onDone={() => finish("r")} />}
            {part === "w" && <Writing key={unit} unit={unit} x={x.write} done={done("w")} onDone={() => finish("w")} />}
            {part === "s" && <Speaking key={unit} x={x.speak} done={done("s")} onDone={() => finish("s")} />}
          </>
        )}
      </Page>
    </>
  )
}

function Reading({ x, onDone }: { x: Exam["read"]; onDone: () => void }) {
  const [picked, setPicked] = useState<Record<number, number>>({})
  const answered = Object.keys(picked).length, right = x.questions.filter((q, i) => picked[i] === q.answer).length
  const pick = (i: number, o: number) => setPicked(p => (p[i] !== undefined ? p : { ...p, [i]: o }))
  useEffect(() => { if (answered === x.questions.length) onDone() }, [answered, x.questions.length, onDone])
  return (
    <>
      <p className="text-sm text-muted-foreground">Lies den Text und beantworte die Fragen, wie im Prüfungsteil Leseverstehen.</p>
      <article lang="es" className="flex flex-col gap-3 rounded-xl border bg-card p-4 leading-relaxed">
        <h2 className="font-heading text-lg font-semibold">{x.title}</h2>
        {x.text.split(/\n\n+/).map((p, i) => <p key={i}>{p}</p>)}
      </article>
      {x.questions.map((q, i) => (
        <fieldset key={i} className="flex flex-col gap-2" data-q="">
          <legend className="mb-2 font-medium" lang="es">{i + 1}. {q.q}</legend>
          {q.options.map((o, k) => {
            const shown = picked[i] !== undefined, ok = shown && k === q.answer, bad = shown && picked[i] === k && !ok
            return (
              <Button
                key={k} variant="outline" data-xopt="" disabled={shown && !ok && !bad} aria-invalid={bad || undefined} onClick={() => pick(i, k)}
                className={cn("h-auto min-h-11 w-full justify-start py-2 text-left whitespace-normal", ok && "border-success text-success disabled:opacity-100")}
              >
                <span lang="es">{o}</span>{ok && <CheckIcon data-icon="inline-end" className="ml-auto" />}
              </Button>
            )
          })}
          {picked[i] !== undefined && <p className="text-sm text-muted-foreground">{q.why}</p>}
        </fieldset>
      ))}
      {answered === x.questions.length && (
        <Alert data-xresult=""><CheckIcon /><AlertTitle>{right} von {x.questions.length} richtig</AlertTitle><AlertDescription>In der Prüfung brauchst du etwa 60 % der Punkte.</AlertDescription></Alert>
      )}
    </>
  )
}

const DRAFT = "pasado.draft."
function Writing({ unit, x, done, onDone }: { unit: number; x: Exam["write"]; done: boolean; onDone: () => void }) {
  const [text, setText] = useState(() => { try { return localStorage.getItem(DRAFT + unit) || "" } catch { return "" } })
  const [model, setModel] = useState(false)
  const n = words(text)
  const save = (v: string) => { setText(v); try { localStorage.setItem(DRAFT + unit, v.slice(0, 5000)) } catch { /* storage blocked: the draft is not kept */ } }
  return (
    <>
      <p className="text-sm text-muted-foreground">Schreib den Text selbst, erst dann vergleichst du mit dem Muster. Niemand korrigiert automatisch: du prüfst dich mit der Liste.</p>
      <div lang="es" className="flex flex-col gap-2 rounded-xl border bg-card p-4">
        <p className="font-medium">{x.task}</p>
        <ul className="flex list-disc flex-col gap-1 pl-5">{x.points.map(p => <li key={p}>{p}</li>)}</ul>
      </div>
      <Field>
        <FieldLabel htmlFor="exam-text">Dein Text</FieldLabel>
        <Textarea id="exam-text" lang="es" spellCheck={false} autoCapitalize="sentences" className="min-h-40" value={text} onChange={e => save(e.target.value)} />
        <FieldDescription data-words="">{n} Wörter · Ziel: {x.words}</FieldDescription>
      </Field>
      {!model ? <Button className={big} data-a="model" disabled={n < 20} onClick={() => setModel(true)}>{n < 20 ? "Schreib erst mindestens 20 Wörter" : "Mit dem Muster vergleichen"}</Button> : (
        <>
          <SectionTitle>Muster</SectionTitle>
          <p lang="es" className="rounded-xl border bg-card p-4 leading-relaxed whitespace-pre-line">{x.model}</p>
          <SectionTitle>Prüf dich selbst</SectionTitle>
          <Checks items={x.check} />
          <Button className={big} data-a="xdone" disabled={done} onClick={onDone}>{done ? "Erledigt" : "Als erledigt markieren"}</Button>
        </>
      )}
    </>
  )
}

function Checks({ items }: { items: string[] }) {
  return (
    <div className="flex flex-col gap-3">
      {items.map((c, i) => (
        <Field key={i} orientation="horizontal">
          <Checkbox id={`chk-${i}`} />
          <FieldLabel htmlFor={`chk-${i}`} className="font-normal">{c}</FieldLabel>
        </Field>
      ))}
    </div>
  )
}

function Speaking({ x, done, onDone }: { x: Exam["speak"]; done: boolean; onDone: () => void }) {
  const [secs, setSecs] = useState(0)
  const [running, setRunning] = useState(false)
  const [model, setModel] = useState(false)
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setSecs(s => s + 1), 1000)
    return () => clearInterval(t)
  }, [running])
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`
  return (
    <>
      <p className="text-sm text-muted-foreground">Sprich laut, ein bis zwei Minuten am Stück, wie im Monolog der mündlichen Prüfung. Die Uhr läuft mit.</p>
      <div lang="es" className="flex flex-col gap-2 rounded-xl border bg-card p-4">
        <p className="font-medium">{x.task}</p>
        <ul className="flex list-disc flex-col gap-1 pl-5">{x.points.map(p => <li key={p}>{p}</li>)}</ul>
      </div>
      <SectionTitle>Nützliche Wendungen</SectionTitle>
      <ul className="flex flex-col gap-2">
        {x.phrases.map(p => (
          <li key={p.es} className="flex items-center gap-2">
            <SpeakButton text={p.es} />
            <span><span lang="es" className="font-medium">{p.es}</span><br /><span className="text-sm text-muted-foreground">{p.de}</span></span>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-3">
        <Button className="h-12 flex-1 text-base" data-a="clock" variant={running ? "secondary" : "default"} onClick={() => setRunning(r => !r)}>
          {running ? <SquareIcon data-icon="inline-start" /> : <PlayIcon data-icon="inline-start" />}{running ? "Stopp" : secs ? "Weiter sprechen" : "Los, ich spreche"}
        </Button>
        <Badge variant="outline" className="h-12 px-4 text-base tabular-nums" data-clock="" aria-live="off">{clock}</Badge>
      </div>
      {!model ? <Button variant="outline" className={big} data-a="model" disabled={secs < 30} onClick={() => { setRunning(false); setModel(true) }}>{secs < 30 ? "Sprich erst mindestens 30 Sekunden" : "Musterantwort hören und lesen"}</Button> : (
        <>
          <SectionTitle>Musterantwort</SectionTitle>
          <div className="flex items-start gap-2 rounded-xl border bg-card p-4">
            <SpeakButton text={x.model} />
            <p lang="es" className="leading-relaxed">{x.model}</p>
          </div>
          <Button className={big} data-a="xdone" disabled={done} onClick={onDone}>{done ? "Erledigt" : "Als erledigt markieren"}</Button>
        </>
      )}
    </>
  )
}
