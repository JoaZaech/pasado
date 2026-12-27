import { useEffect, useRef, useState, type ReactNode } from "react"
import { CheckIcon, FlameIcon, GiftIcon, MicIcon, PartyPopperIcon, ShieldIcon, SnailIcon, TrophyIcon, Volume2Icon, XIcon } from "lucide-react"

import { ConjTable, GapSentence, Page, SpeakButton } from "@/components/app/common"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { E, UNITS, go, ITEMS, PRONOUNS, TENSES, actions, back, estimate, goalMin, course, currentUnit, isIrregular, minToday, remaining, unitPct, session, speak, speakSoon, state, ttsOn } from "@/lib/engine"
import { Core, Fit } from "@/lib/logic"
import type { CItem, Item, KItem, SItem, Task, VItem } from "@/lib/types"
import { cn } from "@/lib/utils"

const big = "h-12 w-full text-base"

function Tag({ children }: { children: ReactNode }) {
  return <Badge variant="secondary" data-tag="" className="self-start">{children}</Badge>
}
function Prompt({ children, word }: { children: ReactNode; word?: boolean }) {
  return <p {...(word ? { "data-word": "" } : { "data-sent": "" })} className={cn("font-heading leading-snug font-semibold", word ? "text-3xl" : "text-xl")}>{children}</p>
}
const German = ({ children }: { children: ReactNode }) => <p data-de="" className="text-muted-foreground">{children}</p>
const Hint = ({ children }: { children: ReactNode }) => <p className="text-sm">{children}</p>

function Example({ es, de }: { es: string; de?: string }) {
  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-1">
        <p lang="es">{es} <SpeakButton text={es} /></p>
        {de && <p className="text-muted-foreground">{de}</p>}
      </CardContent>
    </Card>
  )
}

const ACCENTS = ["á", "é", "í", "ó", "ú", "ñ", "ü", "¿", "¡"]
function AnswerInput({ label = "Antwort auf Spanisch", disabled }: { label?: string; disabled: boolean }) {
  const [val, setVal] = useState("")
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => { ref.current?.focus() }, [])
  const insert = (ch: string) => {
    const el = ref.current
    if (!el) return
    const a = el.selectionStart ?? val.length, b = el.selectionEnd ?? val.length
    setVal(val.slice(0, a) + ch + val.slice(b))
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + ch.length, a + ch.length) })
  }
  return (
    <form className="flex flex-col gap-3" onSubmit={e => { e.preventDefault(); session.typed(val) }}>
      <Field>
        <FieldLabel htmlFor="ans" className="sr-only">{label}</FieldLabel>
        <Input
          id="ans" ref={ref} lang="es" value={val} disabled={disabled} placeholder={label} className="h-12 text-lg md:text-lg"
          autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="done"
          onChange={e => setVal(e.target.value)}
        />
      </Field>
      <div className="grid grid-cols-9 gap-1">
        {ACCENTS.map(a => (
          <Button key={a} type="button" variant="outline" className="h-10 px-0 text-base" tabIndex={-1} disabled={disabled} aria-label={`${a} einfügen`} onClick={() => insert(a)}>{a}</Button>
        ))}
      </div>
      <Button type="submit" data-a="check" className={big} disabled={disabled || !val.trim()}>Prüfen</Button>
    </form>
  )
}

function Options({ c, label, lang = "es" }: { c: Task; label: (o: Item | string) => string; lang?: string }) {
  return (
    <div className="flex flex-col gap-2" data-opts="">
      {c.opts!.map((o, i) => {
        const right = c.answered && session.isRight(o), wrong = c.answered && c.picked === i && !right
        return (
          <Button
            key={i} variant="outline" data-opt="" disabled={c.answered && !right && !wrong} aria-invalid={wrong || undefined}
            className={cn("h-auto min-h-12 w-full justify-start py-2.5 text-left text-base whitespace-normal", right && "border-success text-success disabled:opacity-100")}
            onClick={() => session.pick(i)}
          >
            <span lang={lang}>{label(o)}</span>
            {right && <><CheckIcon data-icon="inline-end" className="ml-auto" /><span className="sr-only">richtig</span></>}
            {wrong && <><XIcon data-icon="inline-end" className="ml-auto" /><span className="sr-only">falsch</span></>}
          </Button>
        )
      })}
    </div>
  )
}

function ListenButtons({ text }: { text: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-2">
      <Button size="icon-lg" className="size-16 rounded-full" data-say={text} aria-label="Nochmal hören" onClick={() => speak(text)}><Volume2Icon className="size-7" /></Button>
      <Button size="icon-lg" variant="secondary" className="size-12 rounded-full" aria-label="Langsam hören" onClick={() => speak(text, true)}><SnailIcon className="size-5" /></Button>
    </div>
  )
}
const Skip = ({ a, onClick, children }: { a: string; onClick: () => void; children: ReactNode }) => (
  <Button variant="link" data-a={a} className="h-11 self-center" disabled={E.S?.cur?.answered} onClick={onClick}>{children}</Button>
)

function MicBlock({ c }: { c: Task }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <Button
        size="icon-lg" variant={c.listening ? "destructive" : "default"} className="size-20 rounded-full" disabled={c.answered}
        aria-label={c.listening ? "Aufnahme stoppen" : "Aufnahme starten"} onClick={session.mic}
      >
        <MicIcon className="size-8" />
      </Button>
      <p role="status" className="min-h-10 text-center text-sm text-muted-foreground">{c.heard || "Tippe aufs Mikrofon und sprich."}</p>
      {(c.tries || 0) >= 2 && !c.answered && !c.listening && <Button variant="outline" onClick={session.giveUp}>Zeig mir die Lösung</Button>}
      <Skip a="noMic" onClick={session.noMic}>Kann gerade nicht sprechen</Skip>
    </div>
  )
}

function Intro({ c }: { c: Task }) {
  const it = c.it
  return (
    <>
      {it.k === "v" ? (
        <>
          <Tag>Neues Wort</Tag>
          <Prompt word><span lang="es">{it.es}</span> <SpeakButton text={it.es} size="icon-lg" /></Prompt>
          <German>{it.de}</German>
          {it.ex && <Example es={it.ex} de={it.exDe} />}
          {it.alt && <p className="text-sm text-muted-foreground">{it.alt}</p>}
        </>
      ) : it.k === "k" ? (
        <>
          <Tag>Neue Form{isIrregular(it.inf, it.tense) ? " · unregelmäßig" : ""}</Tag>
          <Prompt word><span lang="es">{it.inf}</span></Prompt>
          <German>{it.de}</German>
          <Hint><b>{TENSES[it.tense].es}</b> · {TENSES[it.tense].de}</Hint>
          <ConjTable inf={it.inf} tense={it.tense} />
          {c.example && <Example es={c.example.es} de={c.example.de} />}
        </>
      ) : null}
      <Button data-a="intro" className={big} onClick={session.introDone}>Verstanden, üben</Button>
      <Button variant="ghost" data-a="known" className="w-full" onClick={session.known}>Kenne ich schon · überspringen</Button>
    </>
  )
}

function Exercise({ c }: { c: Task }) {
  const it = c.it, done = c.answered
  const v = it as VItem, k = it as KItem, s = it as SItem, x = it as CItem
  switch (c.ex) {
    case "mc": return (<>
      <Tag>Welches Wort passt?</Tag>
      <Prompt><span lang="es"><GapSentence text={v.ex!} form={v.w} /></span></Prompt>
      <German>{v.exDe}</German>
      <Hint>Gesucht: <b data-pron="">{v.de}</b></Hint>
      <Options c={c} label={o => Fit.fit(v, o as VItem)} />
    </>)
    case "mcRev": return (<>
      <Tag>Was bedeutet das Wort?</Tag>
      <Prompt word><span lang="es" data-es="">{v.es}</span> <SpeakButton text={v.es} size="icon-lg" /></Prompt>
      {v.ex && <Example es={v.ex} />}
      <Options c={c} lang="de" label={o => (o as VItem).de} />
    </>)
    case "vgap": return (<>
      <Tag>Ergänze das Wort</Tag>
      <Prompt><span lang="es"><GapSentence text={v.ex!} form={v.w} /></span></Prompt>
      <German>{v.exDe}</German>
      <Hint>Gesucht: <b>{v.de}</b></Hint>
      <AnswerInput label="Fehlendes Wort" disabled={done} />
    </>)
    case "vlisten": return (<>
      <Tag>Hör zu und ergänze</Tag>
      <ListenButtons text={v.ex!} />
      <Prompt><span lang="es"><GapSentence text={v.ex!} form={v.w} /></span></Prompt>
      <AnswerInput label="Fehlendes Wort" disabled={done} />
      <Skip a="noTts" onClick={session.noTts}>Kann gerade nicht hören</Skip>
    </>)
    case "read": return (<>
      <Tag>Lies den Satz laut vor</Tag>
      <Prompt><span lang="es">{v.ex}</span> <SpeakButton text={v.ex!} /></Prompt>
      <German>{v.exDe}</German>
      <MicBlock c={c} />
    </>)
    case "choice": return (<>
      <Tag>Welche Form passt?</Tag>
      <Prompt><span lang="es"><GapSentence text={x.es} /></span></Prompt>
      <German>{x.de}</German>
      <Options c={c} label={o => o as string} />
    </>)
    case "kcloze": return (<>
      <Tag>Setz das Verb ein</Tag>
      <Prompt><span lang="es"><GapSentence text={c.ctx!.es} form={c.ctx!.form} /></span></Prompt>
      <German>{c.ctx!.de}</German>
      {/* Once the form sits, the tense is no longer given away: you read it from the sentence. */}
      <Hint><b lang="es">{k.inf}</b> ({k.de}){(state(k.id)?.r ?? 0) < 3 && <> · {TENSES[k.tense].es}</>}</Hint>
      <AnswerInput label="Verbform" disabled={done} />
    </>)
    case "kform": return (<>
      <Tag>Welche Form?</Tag>
      <Prompt word><span data-kform={`${k.inf}|${k.tense}|${c.person}`}><span className="text-muted-foreground">{PRONOUNS[c.person!]}</span> · <span lang="es">{k.inf}</span></span></Prompt>
      <Hint><b>{TENSES[k.tense].es}</b> · {TENSES[k.tense].de} · {k.de}</Hint>
      <AnswerInput label="Verbform" disabled={done} />
    </>)
    case "cloze": return (<>
      <Tag>Ergänze den Satz</Tag>
      <Prompt><span lang="es"><GapSentence text={s.es} form={s.form} /></span></Prompt>
      <German>{s.de}</German>
      {s.verb ? <Hint><b lang="es">{s.verb}</b> · {TENSES[s.tense!].es}</Hint> : s.hint ? <Hint>{s.hint}</Hint> : null}
      <AnswerInput label="Fehlendes Wort" disabled={done} />
    </>)
    case "type": return (<>
      <Tag>Übersetze ins Spanische</Tag>
      <Prompt word={it.k === "v"}>{(it as VItem | SItem).de}</Prompt>
      {it.k === "v" && v.exDe && <p className="text-muted-foreground">Wie in: {v.exDe}</p>}
      <AnswerInput disabled={done} />
    </>)
    case "listen": return (<>
      <Tag>Schreib, was du hörst</Tag>
      <ListenButtons text={s.es} />
      <AnswerInput label="Was hörst du?" disabled={done} />
      <Skip a="noTts" onClick={session.noTts}>Kann gerade nicht hören</Skip>
    </>)
    case "speak": return (<>
      <Tag>Sag es auf Spanisch</Tag>
      <Prompt>{s.de}</Prompt>
      <MicBlock c={c} />
    </>)
    case "tiles": return (<>
      <Tag>Bau den Satz auf Spanisch</Tag>
      <Prompt>{s.de}</Prompt>
      <div className="flex min-h-14 flex-wrap content-start gap-2 border-b pb-3" data-built="">
        {c.chosen!.map(t => <Button key={t.i} lang="es" variant="secondary" className="h-11 text-base" disabled={done} onClick={() => session.untile(t)}>{t.w}</Button>)}
      </div>
      <div className="flex flex-wrap gap-2" data-pool="">
        {c.pool!.map(t => (
          <Button key={t.i} lang="es" variant="outline" data-tile="" className={cn("h-11 text-base", c.chosen!.includes(t) && "invisible")} disabled={done} onClick={() => session.tile(t)}>{t.w}</Button>
        ))}
      </div>
      <Button data-a="checkTiles" className={big} disabled={done || !c.chosen!.length} onClick={session.checkTiles}>Prüfen</Button>
    </>)
  }
}

function FeedbackSheet({ c }: { c: Task }) {
  const S = E.S!, fb = c.fb!, q = c.result!
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => { ref.current?.focus({ preventScroll: true }) }, [])
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background pb-[env(safe-area-inset-bottom)] shadow-lg" role="region" aria-label="Ergebnis">
      <div className="mx-auto flex max-h-[70svh] w-full max-w-md flex-col gap-3 overflow-y-auto p-4">
        <Alert id="fb" variant={q === 0 ? "destructive" : "default"}>
          {q === 0 ? <XIcon /> : <CheckIcon />}
          <AlertTitle data-fb-title="" className={cn(q === 2 && "text-success", q === 1 && "text-warning")}>
            {c.title}{q > 0 && S.combo >= 3 && S.combo % 5 === 0 ? ` · ${S.combo} in Folge` : ""}
          </AlertTitle>
          <AlertDescription className="flex flex-col gap-1">
            {fb.note && <p>{fb.note}</p>}
            {fb.expected && <p className="text-base font-medium text-foreground" lang="es">{fb.expected} <SpeakButton text={fb.expected} /></p>}
            {fb.de && <p>{fb.de}</p>}
            {fb.alt && <p>{fb.alt}</p>}
          </AlertDescription>
        </Alert>
        {fb.table && <ConjTable inf={fb.table.inf} tense={fb.table.tense} mark={fb.table.person} all />}
        <div className="flex gap-2">
          {q === 0 && fb.override && <Button variant="outline" data-a="override" className="h-12 flex-1" onClick={session.override}>Ich lag richtig</Button>}
          <Button ref={ref} id="nextBtn" aria-describedby="fb" className="h-12 flex-1 text-base" onClick={session.next}>Weiter</Button>
        </div>
      </div>
    </div>
  )
}

export function SessionView() {
  const S = E.S!, c = S.cur!
  // Read new words and listening tasks aloud once per task.
  useEffect(() => {
    if (!ttsOn()) return
    const it = c.it
    const text = c.intro ? (it.k === "v" ? it.es : "") : c.ex === "mcRev" ? (it as VItem).ex || (it as VItem).es
      : c.ex === "vlisten" ? (it as VItem).ex! : c.ex === "listen" ? (it as SItem).es : ""
    if (!text) return
    const t = speakSoon(c, text)
    return () => clearTimeout(t)
  }, [c, c.ex, c.intro])
  const quit = <Button variant="ghost" size="icon-lg" className="size-11" aria-label="Beenden" data-a="quit" onClick={S.idx === 0 ? back : undefined}><XIcon /></Button>
  return (
    <>
      <header className="sticky top-0 z-10 bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-md items-center gap-2 px-2">
          {S.idx === 0 ? quit : (
            <AlertDialog>
              <AlertDialogTrigger render={quit} />
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Runde beenden?</AlertDialogTitle>
                  <AlertDialogDescription>Dein Fortschritt bis hier ist gespeichert.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Weiterlernen</AlertDialogCancel>
                  <AlertDialogAction onClick={back}>Beenden</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          <Progress value={Math.round((S.idx / S.queue.length) * 100)} aria-label="Fortschritt der Runde" className="flex-1 **:data-[slot=progress-track]:h-2.5" />
          {S.combo >= 3 && <Badge variant="outline"><FlameIcon />{S.combo}</Badge>}
          <Badge variant="secondary" className="mr-2 tabular-nums" data-left="">noch ca. {estimate(remaining(S))} Min</Badge>
        </div>
      </header>
      <Page className={c.answered ? "pb-[calc(70svh+1rem)]" : undefined}>
        {c.intro ? <Intro c={c} /> : <Exercise key={`${S.idx}:${c.ex}`} c={c} />}
      </Page>
      {c.answered && <FeedbackSheet key={S.idx} c={c} />}
    </>
  )
}

export function SummaryView() {
  const S = E.S!
  const pct = S.total ? Math.round((S.right / S.total) * 100) : 0
  const t = Core.today(), streak = E.store.streak.count
  const tomorrow = [...ITEMS.keys()].filter(id => state(id)?.d === t + 1).length
  const unit = currentUnit(), cs = course(), prev = unit ? UNITS.find(u => u.n === unit.n - 1) : UNITS[UNITS.length - 1]
  const Big = pct === 100 ? TrophyIcon : PartyPopperIcon
  return (
    <Page className="items-stretch pt-10 text-center" >
      <div data-sum="" className="flex flex-col items-center gap-2">
        <Big className="size-14 text-primary" />
        <h1 lang="es" className="font-heading text-3xl font-semibold">{pct === 100 ? "¡Perfecto!" : "¡Buen trabajo!"}</h1>
        <p className="text-muted-foreground">{S.title}</p>
      </div>
      <div className="grid grid-cols-3 gap-2" data-sum-stats="">
        {[[`${Math.max(1, Math.round(S.secs / 60))} Min`, `gelernt · +${S.xp} XP`], [`${pct}%`, "beim 1. Versuch"], [S.fresh, "neu gelernt"]].map(([n, l]) => (
          <Card key={l} size="sm">
            <CardHeader>
              <CardTitle className="text-2xl tabular-nums">{n}</CardTitle>
              <CardDescription>{l}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        {streak} {streak === 1 ? "Tag" : "Tage"} in Folge · heute {minToday()} von {goalMin()} Minuten
      </p>
      {S.gift && (
        <Alert data-gift="">
          <GiftIcon />
          <AlertTitle>Tagesziel geschafft!</AlertTitle>
          <AlertDescription>Deine Überraschung für heute: +{S.gift} XP.</AlertDescription>
        </Alert>
      )}
      {S.froze && (
        <Alert>
          <ShieldIcon />
          <AlertTitle>Serie gerettet</AlertTitle>
          <AlertDescription>Du hast einen Tag verpasst, ein Serienschutz hat ihn überbrückt.</AlertDescription>
        </Alert>
      )}
      {S.ach.length > 0 && (
        <Alert>
          <TrophyIcon />
          <AlertTitle>Neuer Erfolg!</AlertTitle>
          <AlertDescription>{S.ach.join(" · ")}</AlertDescription>
        </Alert>
      )}
      {unit && unitPct(unit) >= 0.6 && !E.store.done["d:" + unit.n] && (
        <Button variant="secondary" className={big} data-a="toDialog" onClick={() => actions.openDialog(unit.n)}>Jetzt hören: Dialog der Lektion {unit.n}</Button>
      )}
      {prev && prev.n >= 5 && !["r", "w", "s"].every(p => E.store.done[`x:${prev.n}:${p}`]) && (
        <Button variant="secondary" className={big} data-a="toExam" onClick={() => go("exam", prev.n)}>Prüfungstraining zu Lektion {prev.n}</Button>
      )}
      <p className="text-sm text-muted-foreground">Kurs bis B1: {Math.round(cs.met * 100)} % kennengelernt, {Math.round(cs.solid * 100)} % sitzen. Morgen {tomorrow === 1 ? "wartet 1 Wiederholung" : `warten ${tomorrow} Wiederholungen`}{unit ? ` und es geht weiter in Lektion ${unit.n}` : ""}.{E.store.streak.count % 7 === 6 && E.store.streak.freeze < 2 && " Morgen gibt es außerdem einen Serienschutz."}</p>
      <Button className={big} data-a="done" onClick={back}>Fertig</Button>
      <Button variant="outline" className={big} data-a="again" onClick={() => actions.daily(true)}>Noch eine Runde</Button>
    </Page>
  )
}
