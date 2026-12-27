import { useEffect, useState } from "react"
import { BookOpenIcon, LayersIcon, PuzzleIcon, SearchIcon, TimerIcon } from "lucide-react"

import { ConjTable, NavRow, Page, SectionTitle, SpeakButton, TabBar, TabTitle, TopBar } from "@/components/app/common"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item"
import { Progress } from "@/components/ui/progress"
import { BY_VERB, CTX, E, GROUPS, TENSES, TENSE_KEYS, VERBS, actions, dictSearch, go, hardIds, isIrregular, learned, state } from "@/lib/engine"
import type { Group } from "@/lib/types"
import { cn } from "@/lib/utils"

function GroupCard({ g }: { g: Group }) {
  const n = learned(g.ids)
  return (
    <Card size="sm" data-a="focus" data-g={g.id} role="button" tabIndex={0} className="cursor-pointer hover:bg-muted"
      onClick={() => actions.focus(g.id)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); actions.focus(g.id) } }}>
      <CardHeader>
        <CardTitle>{g.title}</CardTitle>
        {g.sub && <CardDescription>{g.sub}</CardDescription>}
      </CardHeader>
      <CardContent className="mt-auto flex flex-col gap-1.5">
        <Progress value={Math.round((n / g.ids.length) * 100)} aria-label={`${g.title}: gelernt`} />
        <p className="text-xs text-muted-foreground tabular-nums">{n} / {g.ids.length} gelernt</p>
      </CardContent>
    </Card>
  )
}

function Section({ title, k, pos }: { title: string; k: Group["k"]; pos?: string }) {
  const gs = GROUPS.filter(g => g.k === k && g.unit == null && g.ids.length && (!pos || g.pos === pos))
  if (!gs.length) return null
  return (
    <>
      <SectionTitle>{title}</SectionTitle>
      <div className="grid grid-cols-2 gap-2">{gs.map(g => <GroupCard key={g.id} g={g} />)}</div>
    </>
  )
}

export function PracticeView() {
  const hard = hardIds().length, best = E.store.best.match
  const words = GROUPS.filter(g => g.k === "v").reduce((n, g) => n + g.ids.length, 0)
  return (
    <>
      <Page tabs>
        <TabTitle>Gezielt üben</TabTitle>
        {hard > 0 && <NavRow icon={PuzzleIcon} title="Schwierige Karten" sub={`${hard} Karten, die oft falsch waren`} onClick={actions.hard} />}
        <NavRow icon={LayersIcon} title="Paare finden" sub={best ? `Spiel · Rekord ${best} s` : "Spiel gegen die Uhr"} data-a="match" onClick={() => { go("match"); actions.newMatch() }} />
        <NavRow icon={BookOpenIcon} title="Verb-Trainer" sub={`${VERBS.length} Verben in allen Zeiten, geübt im Satz`} onClick={() => go("verbs")} />
        <NavRow icon={SearchIcon} title="Wörterbuch" sub={`${words} Wörter`} onClick={() => go("dict")} />
        <Section title="Zeiten: Verben im Satz" k="k" />
        <Section title="Knifflige Entscheidungen" k="c" />
        <Section title="Sätze nach Zeiten" k="s" />
        <Section title="Wortschatz: Nomen" k="v" pos="noun" />
        <Section title="Wortschatz: Adjektive" k="v" pos="adj" />
        <Section title="Wortschatz: Verben" k="v" pos="verb" />
        <Section title="Wortschatz: Zeit und Verbindungswörter" k="v" pos="other" />
        <p className="text-sm text-muted-foreground">Die Wortfelder der Lektionen findest du im Kurs bei der jeweiligen Lektion.</p>
      </Page>
      <TabBar />
    </>
  )
}

export function MatchView() {
  const M = E.M
  useEffect(() => { if (!E.M) actions.newMatch() }, [])
  if (!M) return null
  return (
    <>
      <TopBar title="Paare finden" right={<Badge variant="secondary" className="mr-2 tabular-nums"><TimerIcon />{M.secs} s</Badge>} />
      <Page>
        {M.won ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon"><TimerIcon /></EmptyMedia>
              <EmptyTitle>{M.secs} Sekunden</EmptyTitle>
              <EmptyDescription>{M.record ? "Neuer Rekord! " : `Rekord: ${E.store.best.match} s. `}+15 XP</EmptyDescription>
            </EmptyHeader>
            <Button className="h-12 w-full text-base" onClick={actions.newMatch}>Nochmal spielen</Button>
          </Empty>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">Tippe ein spanisches Wort und seine deutsche Bedeutung.</p>
            <div className="grid grid-cols-2 gap-2">
              {M.cards.map((c, i) => (
                <Button
                  key={i} lang={c.lang} data-mcard={c.id} variant={M.sel === i ? "default" : "outline"} aria-pressed={M.sel === i}
                  aria-invalid={M.miss?.includes(i) || undefined} disabled={M.gone.has(i)}
                  className={cn("h-auto min-h-16 py-2 text-base whitespace-normal", M.gone.has(i) && "invisible")}
                  onClick={() => actions.matchCard(i)}
                >
                  {c.t}
                </Button>
              ))}
            </div>
          </>
        )}
      </Page>
    </>
  )
}

function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <InputGroup className="h-11">
      <InputGroupAddon><SearchIcon /></InputGroupAddon>
      <InputGroupInput value={value} onChange={e => onChange(e.target.value)} placeholder={label} aria-label={label} autoComplete="off" className="text-base md:text-base" />
    </InputGroup>
  )
}

export function VerbsView() {
  const [q, setQ] = useState("")
  const needle = q.trim().toLowerCase()
  const hits = VERBS.filter(([inf, de]) => (inf + " " + de).toLowerCase().includes(needle))
  return (
    <>
      <TopBar title="Verb-Trainer" />
      <Page>
        <p className="text-sm text-muted-foreground">Wähle ein Verb: du siehst alle Zeiten und übst es in ganzen Sätzen.</p>
        <SearchBox value={q} onChange={setQ} label="Verb suchen (spanisch oder deutsch)" />
        <div className="grid grid-cols-2 gap-2">
          {hits.map(([inf, de]) => (
            <Item key={inf} variant="outline" size="xs" render={<button type="button" onClick={() => go("verb", inf)} />} className="text-left hover:bg-muted">
              <ItemContent>
                <ItemTitle lang="es">{inf}</ItemTitle>
                <ItemDescription className="line-clamp-1">{de}</ItemDescription>
              </ItemContent>
            </Item>
          ))}
        </div>
        {!hits.length && <p className="text-sm text-muted-foreground">Kein Verb gefunden.</p>}
      </Page>
    </>
  )
}

export function VerbView() {
  const inf = E.param as string
  const de = VERBS.find(v => v[0] === inf)?.[1]
  const ids = BY_VERB[inf] || []
  return (
    <>
      <TopBar title={inf} right={<SpeakButton text={inf} size="icon-lg" />} />
      <Page>
        <p className="text-muted-foreground">{de}</p>
        {ids.length > 0 && (
          <Button className="h-12 w-full text-base" onClick={() => actions.focusVerb(inf)}>Dieses Verb in Sätzen üben · {learned(ids)}/{ids.length}</Button>
        )}
        {TENSE_KEYS.map(t => {
          const c = (CTX[inf + ":" + t] || [])[0]
          return (
            <Card key={t} size="sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">{TENSES[t].es}{isIrregular(inf, t) && <Badge variant="outline">unregelmäßig</Badge>}</CardTitle>
                <CardDescription>{TENSES[t].de}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                <ConjTable inf={inf} tense={t} all />
                {c && (
                  <div>
                    <p lang="es">{c.es} <SpeakButton text={c.es} /></p>
                    <p className="text-muted-foreground">{c.de}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </Page>
    </>
  )
}

export function DictView() {
  const [q, setQ] = useState("")
  const hits = dictSearch(q)
  return (
    <>
      <TopBar title="Wörterbuch" />
      <Page>
        <SearchBox value={q} onChange={setQ} label="Suchen (spanisch oder deutsch)" />
        {!hits ? <p className="text-sm text-muted-foreground">Gib mindestens zwei Buchstaben ein.</p>
          : !hits.length ? <p className="text-sm text-muted-foreground">Nichts gefunden.</p> : (
            <ItemGroup>
              {hits.map(i => {
                const st = state(i.id)
                return (
                  <Item key={i.id} variant="outline" size="xs">
                    <ItemContent>
                      <ItemTitle><span lang="es">{i.es}</span> · <span className="font-normal">{i.de}</span></ItemTitle>
                      {i.ex && <ItemDescription lang="es">{i.ex}</ItemDescription>}
                    </ItemContent>
                    <ItemActions>
                      {st && <Badge variant={st.i >= 21 ? "default" : "secondary"}>{st.i >= 21 ? "sicher" : "gelernt"}</Badge>}
                      <SpeakButton text={i.es} />
                    </ItemActions>
                  </Item>
                )
              })}
            </ItemGroup>
          )}
      </Page>
    </>
  )
}
