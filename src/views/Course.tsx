import { useEffect, useRef } from "react"
import { BlocksIcon, CheckIcon, XIcon, CogIcon, FlameIcon, LightbulbIcon, LinkIcon, MessageCircleIcon, MessagesSquareIcon, PaletteIcon, PlayIcon, SquareIcon, StarIcon, ZapIcon } from "lucide-react"

import { NavRow, Page, Ring, SectionTitle, SpeakButton, TabBar, TopBar } from "@/components/app/common"
import { Badge } from "@/components/ui/badge"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { FieldLegend, FieldSet } from "@/components/ui/field"
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Message, MessageContent, MessageGroup, MessageHeader } from "@/components/ui/message"
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"
import { E, TASKS, UNITS, actions, buildDaily, canSpeak, dueIds, go, goalXp, group, learned, level, levelFloor, streakNow, todayHist, unitOf, unitPct } from "@/lib/engine"
import { cn } from "@/lib/utils"

export function HomeView() {
  const { store } = E
  const n = TASKS[store.settings.min] || 24, todo = buildDaily(false), doneToday = !todo.length
  const h = todayHist(), goal = goalXp(), lv = level(store.xp), lo = levelFloor(lv), hi = levelFloor(lv + 1)
  const cur = UNITS.find(u => unitPct(u) < 0.8) || UNITS[UNITS.length - 1]
  return (
    <>
      <Page tabs>
        <header className="flex items-center gap-2">
          <div className="flex-1">
            <p className="font-heading text-2xl font-semibold tracking-tight">Pasado</p>
            <p lang="es" className="text-sm text-muted-foreground">tu español, cada día</p>
          </div>
          <Badge variant="outline" title="Tage in Folge"><FlameIcon />{streakNow()}</Badge>
          <Badge variant="outline" title="Level"><StarIcon />Level {lv}</Badge>
        </header>

        <Card>
          <CardHeader>
            <CardTitle>Tagesziel</CardTitle>
            <CardDescription>{dueIds().length} Wiederholungen fällig · {store.xp - lo} / {hi - lo} XP bis Level {lv + 1}</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center gap-4">
            <Ring pct={h.xp / goal} className="size-16 text-base">{h.xp >= goal ? <><CheckIcon className="size-6 text-success" /><span className="sr-only">Tagesziel erreicht</span></> : `${Math.round((h.xp / goal) * 100)}%`}</Ring>
            <div>
              <p className="text-2xl font-semibold tabular-nums">{h.xp} / {goal} XP</p>
              <p className="text-muted-foreground">heute gesammelt</p>
            </div>
          </CardContent>
          <CardFooter>
            <Button data-a="daily" className="h-12 w-full text-base" onClick={() => actions.daily(doneToday)}>
              <ZapIcon data-icon="inline-start" />
              {doneToday ? "Für heute fertig · Extra-Runde" : `Heute lernen · ${Math.min(todo.length, n)} Aufgaben`}
            </Button>
          </CardFooter>
        </Card>

        <SectionTitle>Dein Kurs: von A2 zu B1</SectionTitle>
        {UNITS.length === 0 && (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>Noch keine Lektionen</EmptyTitle>
              <EmptyDescription>Unter „Üben“ findest du alle Themen.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        <div className="flex flex-col gap-2">
          {UNITS.map(u => {
            const p = unitPct(u)
            return (
              <Item
                key={u.n} variant={u === cur ? "muted" : "outline"} data-a="unit" data-n={u.n}
                render={<button type="button" onClick={() => go("unit", u.n)} />}
                className={cn("min-h-16 text-left hover:bg-muted", u === cur && "border-primary")}
              >
                <ItemMedia>
                  <Ring pct={p}>{p >= 0.8 ? <><CheckIcon className="size-5 text-success" /><span className="sr-only">abgeschlossen</span></> : u.n}</Ring>
                </ItemMedia>
                <ItemContent>
                  <ItemDescription>{u.level} · Lektion {u.n}{u === cur ? " · hier geht es weiter" : ""}</ItemDescription>
                  <ItemTitle>{u.title}</ItemTitle>
                  <ItemDescription lang="es">{u.es}</ItemDescription>
                </ItemContent>
              </Item>
            )
          })}
        </div>
      </Page>
      <TabBar />
    </>
  )
}

const POS_ICON = { noun: BlocksIcon, adj: PaletteIcon, verb: ZapIcon, other: LinkIcon }

export function UnitView() {
  const u = unitOf(E.param as number)!
  const { done } = E.store
  const kg = u.tenses.map(t => group("k:" + t)).filter(g => !!g)
  return (
    <>
      <TopBar title={`Lektion ${u.n}`} right={<Badge variant="secondary" className="mr-2">{u.level}</Badge>} />
      <Page>
        <div>
          <p className="text-sm text-muted-foreground" lang="es">{u.es}</p>
          <h2 className="font-heading text-2xl font-semibold tracking-tight">{u.title}</h2>
        </div>
        <Progress value={Math.round(unitPct(u) * 100)}>
          <ProgressLabel>Gelernt</ProgressLabel>
          <ProgressValue>{() => `${learned(u.ids)} / ${u.ids.length} Karten`}</ProgressValue>
        </Progress>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
          {u.goals.map(g => <li key={g}>{g}</li>)}
        </ul>
        <Button data-a="unitMix" className="h-12 w-full text-base" onClick={() => actions.unitMix(u.n)}>Lektion lernen</Button>

        <SectionTitle>Grammatik</SectionTitle>
        {u.grammar.map((g, i) => (
          <NavRow key={i} icon={LightbulbIcon} title={g.title} sub="Erklärung lesen" done={!!done[`g:${u.n}:${i}`]} onClick={() => actions.unitGrammar(u.n, i)} />
        ))}
        {kg.length > 0 && <SectionTitle>Verben im Satz</SectionTitle>}
        {kg.map(g => (
          <NavRow key={g.id} icon={CogIcon} title={g.title} sub={`${learned(g.ids)} / ${g.ids.length} Verben · ${g.sub}`} done={learned(g.ids) === g.ids.length} onClick={() => actions.focus(g.id)} />
        ))}
        <SectionTitle>Wortschatz</SectionTitle>
        {u.vgs.map(g => (
          <NavRow key={g.id} icon={POS_ICON[g.pos as keyof typeof POS_ICON]} title={g.title} sub={`${learned(g.ids)} / ${g.ids.length} Wörter`} done={learned(g.ids) === g.ids.length} onClick={() => actions.focus(g.id)} />
        ))}
        <SectionTitle>Sätze und Dialog</SectionTitle>
        {u.sg && (
          <NavRow icon={MessageCircleIcon} title="Sätze der Lektion" sub={`${learned(u.sg.ids)} / ${u.sg.ids.length} Sätze`} done={learned(u.sg.ids) === u.sg.ids.length} onClick={() => actions.focus(u.sg!.id)} />
        )}
        <NavRow icon={MessagesSquareIcon} title={u.dialog.title} sub="Dialog hören, lesen und verstehen" done={!!done["d:" + u.n]} data-a="dialog" onClick={() => actions.openDialog(u.n)} />
      </Page>
    </>
  )
}

export function DialogView() {
  const D = E.D!, d = unitOf(D.n)!.dialog
  const first = d.lines[0].who
  const allAnswered = Object.keys(D.ans).length === d.questions.length
  const playingRef = useRef<HTMLDivElement>(null)
  useEffect(() => { playingRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }) }, [D.playing])
  return (
    <>
      <TopBar title={d.title} />
      <Page>
        <p className="text-sm text-muted-foreground">Tippe auf einen Satz, um die Übersetzung zu sehen.</p>
        {canSpeak() && (
          <Button variant="outline" className="h-11" onClick={() => (D.playing != null ? actions.stopDialog() : actions.playDialog())}>
            {D.playing != null ? <SquareIcon data-icon="inline-start" /> : <PlayIcon data-icon="inline-start" />}
            {D.playing != null ? "Anhalten" : "Ganzen Dialog anhören"}
          </Button>
        )}
        <MessageGroup>
          {d.lines.map((l, i) => {
            const align = l.who === first ? "start" : "end"
            return (
              <Message key={i} align={align} ref={D.playing === i ? playingRef : undefined}>
                <MessageContent>
                  <MessageHeader>{l.who}</MessageHeader>
                  <Bubble align={align} variant={D.playing === i ? "default" : align === "start" ? "muted" : "tinted"}>
                    <BubbleContent render={<button type="button" data-line="" onClick={() => actions.toggleLine(i)} />}>
                      <span lang="es">{l.es}</span>
                      {D.shown.has(i) && <span className="mt-1 block text-xs opacity-80">{l.de}</span>}
                    </BubbleContent>
                  </Bubble>
                </MessageContent>
                <SpeakButton text={l.es} className="self-end" />
              </Message>
            )
          })}
        </MessageGroup>

        <SectionTitle>Hast du es verstanden?</SectionTitle>
        {d.questions.map((q, i) => {
          const a = D.ans[i]
          return (
            <FieldSet key={i}>
              <FieldLegend variant="label">{q.q}</FieldLegend>
              <div className="flex flex-col gap-2">
                {q.options.map((o, j) => {
                  const right = a != null && o === q.answer, wrong = a === j && !right
                  return (
                    <Button
                      key={j} variant="outline" data-dopt={o === q.answer ? "1" : "0"} disabled={a != null && !right && !wrong} aria-invalid={wrong || undefined}
                      className={cn("h-auto min-h-11 justify-start py-2 text-left whitespace-normal", right && "border-success text-success disabled:opacity-100")}
                      onClick={() => actions.answerDialog(i, j)}
                    >
                      {o}
                      {right && <><CheckIcon data-icon="inline-end" className="ml-auto" /><span className="sr-only">richtig</span></>}
                      {wrong && <><XIcon data-icon="inline-end" className="ml-auto" /><span className="sr-only">falsch</span></>}
                    </Button>
                  )
                })}
              </div>
            </FieldSet>
          )
        })}
        {allAnswered && <Button data-a="ddone" className="h-12 w-full text-base" onClick={actions.finishDialog}>Dialog abschließen</Button>}
      </Page>
    </>
  )
}
