import { useEffect, useRef, useState } from "react"
import { GraduationCapIcon, BlocksIcon, CheckIcon, CogIcon, FlameIcon, LightbulbIcon, LinkIcon, MessageCircleIcon, MessagesSquareIcon, PaletteIcon, PlayIcon, ShieldIcon, SquareIcon, StarIcon, XIcon, ZapIcon } from "lucide-react"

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
import { E, UNITS, actions, buildDaily, course, dailyPlan, canSpeak, solid, state, dueIds, estimate, go, goalMin, group, minToday, learned, level, streakAtRisk, streakNow, todayHist, week, unitOf, unitPct } from "@/lib/engine"
import { cn } from "@/lib/utils"

export function HomeView() {
  const { store } = E
  const todo = buildDaily(false), doneToday = !todo.length, plan = dailyPlan(todo)
  const h = todayHist(), goal = goalMin(), mins = minToday(), left = Math.max(0, goal - mins), lv = level(store.xp)
  const cur = UNITS.find(u => unitPct(u) < 0.8) || UNITS[UNITS.length - 1], cs = course()
  return (
    <>
      <Page tabs>
        <header className="flex items-center gap-2">
          <div className="flex-1">
            <p className="font-heading text-2xl font-semibold tracking-tight">Pasado</p>
            <p lang="es" className="text-sm text-muted-foreground">tu español, cada día</p>
          </div>
          <Badge variant="outline" title="Tage in Folge"><FlameIcon />{streakNow()}</Badge>
          {store.streak.freeze > 0 && <Badge variant="outline" title="Serienschutz: rettet einen verpassten Tag"><ShieldIcon />{store.streak.freeze}</Badge>}
          <Badge variant="outline" title="Level"><StarIcon />Level {lv}</Badge>
        </header>

        <Card>
          <CardHeader>
            <CardTitle>Tagesziel: {goal} Minuten</CardTitle>
            <CardDescription data-course="">{dueIds().length === 1 ? "1 Wiederholung" : `${dueIds().length} Wiederholungen`} fällig · Kurs bis B1: {Math.round(cs.met * 100)} % kennengelernt, {Math.round(cs.solid * 100)} % sitzen</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center gap-4">
            <Ring pct={mins / goal} className="size-16 text-base">{mins >= goal ? <><CheckIcon className="size-6 text-success" /><span className="sr-only">Tagesziel erreicht</span></> : `${left}′`}</Ring>
            <div>
              <p className="text-2xl font-semibold tabular-nums" data-mins="">{mins} / {goal} Min</p>
              <p className="text-muted-foreground">{mins >= goal ? "Tagesziel geschafft" : `noch ${left} Min für heute`} · {h.xp} XP</p>
            </div>
          </CardContent>
          <CardContent className="flex flex-col gap-2">
            <ol className="flex justify-between" aria-label="Die letzten sieben Tage" data-week="">
              {week().map(({ d, level: l }) => (
                <li key={d} className="flex flex-col items-center gap-1 text-xs text-muted-foreground">
                  <span className={cn("flex size-8 items-center justify-center rounded-full border", l === 2 && "border-primary bg-primary text-primary-foreground", l === 1 && "border-primary text-primary")}>
                    {l === 2 ? <CheckIcon className="size-4" /> : l === 1 ? <FlameIcon className="size-4" /> : null}
                    <span className="sr-only">{l === 2 ? "Ziel erreicht" : l === 1 ? "geübt" : "nicht geübt"}</span>
                  </span>
                  {new Date(d * 864e5).toLocaleDateString("de-DE", { weekday: "short", timeZone: "UTC" })}
                </li>
              ))}
            </ol>
            {streakAtRisk() && <p className="text-sm font-medium text-primary" data-risk="">Lern heute, damit deine Serie von {streakNow()} {streakNow() === 1 ? "Tag" : "Tagen"} weiterläuft.</p>}
          </CardContent>
          {!doneToday && (
            <CardContent data-plan="">
              <p className="text-sm text-muted-foreground">
                {plan.review > 0 && <>Zuerst {plan.review} {plan.review === 1 ? "Wiederholung" : "Wiederholungen"}. </>}
                {plan.fresh > 0 && <>{plan.review > 0 ? "Dann" : "Heute"} {plan.fresh} neue {plan.fresh === 1 ? "Karte" : "Karten"}{plan.unit && <> aus Lektion {plan.unit.n}</>}{plan.topics.length > 0 && <>: {plan.topics.join(", ")}</>}.</>}
              </p>
            </CardContent>
          )}
          <CardFooter>
            <Button data-a="daily" className="h-12 w-full text-base" onClick={() => actions.daily(doneToday)}>
              <ZapIcon data-icon="inline-start" />
              {!doneToday ? `${mins > 0 ? "Weiterlernen" : "Heute lernen"} · ca. ${estimate(plan.review + plan.fresh * 2)} Min`
                : left > 0 ? `Weiter üben · noch ${left} Min` : "Für heute fertig · Extra-Runde"}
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
  const [sure, setSure] = useState(false)
  const fresh = u.cards.filter(id => !state(id)).length
  const extra = u.ids.filter(id => !u.cards.includes(id)).length
  return (
    <>
      <TopBar title={`Lektion ${u.n}`} right={<Badge variant="secondary" className="mr-2">{u.level}</Badge>} />
      <Page>
        <div>
          <p className="text-sm text-muted-foreground" lang="es">{u.es}</p>
          <h2 className="font-heading text-2xl font-semibold tracking-tight">{u.title}</h2>
        </div>
        <Progress value={Math.round(unitPct(u) * 100)}>
          <ProgressLabel>Kennengelernt</ProgressLabel>
          <ProgressValue>{() => `${learned(u.cards)} / ${u.cards.length} Karten · ${solid(u.cards)} sitzen`}</ProgressValue>
        </Progress>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
          {u.goals.map(g => <li key={g}>{g}</li>)}
        </ul>
        {extra > 0 && <p className="text-sm text-muted-foreground" data-core="">Der Kurs führt dich durch die {u.cards.length} wichtigsten Karten dieser Lektion. Weitere {extra} Wörter und Sätze sind freiwillig: Tipp unten auf eine Gruppe, um sie zu üben.</p>}
        <Button data-a="unitMix" className="h-12 w-full text-base" onClick={() => actions.unitMix(u.n)}>Lektion lernen</Button>
        {fresh > 0 && (
          <Button variant="outline" data-a="skipUnit" className="h-auto min-h-11 w-full py-2 whitespace-normal" onClick={() => (sure ? (actions.skipUnit(u.n), setSure(false)) : setSure(true))}>
            {sure ? `Sicher? ${fresh} Karten als bekannt markieren` : "Das kann ich schon · Lektion überspringen"}
          </Button>
        )}
        {sure && <p className="text-sm text-muted-foreground">Die Karten kommen in den nächsten Wochen als Wiederholung zur Kontrolle. Was du doch nicht kannst, bleibt so im Kurs.</p>}

        <SectionTitle>Grammatik</SectionTitle>
        {u.grammar.map((g, i) => (
          <NavRow key={i} icon={LightbulbIcon} title={g.title} sub="Erklärung lesen" done={!!done[`g:${u.n}:${i}`]} onClick={() => actions.unitGrammar(u.n, i)} />
        ))}
        {kg.length > 0 && <SectionTitle>Verben im Satz</SectionTitle>}
        {kg.map(g => (
          <NavRow key={g.id} icon={CogIcon} title={g.title} sub={`${learned(g.ids)} / ${g.ids.length} Verben · ${g.sub}`} done={learned(g.ids) === g.ids.length} onClick={() => go("group", g.id)} />
        ))}
        <SectionTitle>Wortschatz</SectionTitle>
        {u.vgs.map(g => (
          <NavRow key={g.id} icon={POS_ICON[g.pos as keyof typeof POS_ICON]} title={g.title} sub={`${learned(g.ids)} / ${g.ids.length} Wörter`} done={learned(g.ids) === g.ids.length} onClick={() => go("group", g.id)} />
        ))}
        <SectionTitle>Sätze und Dialog</SectionTitle>
        {u.sg && (
          <NavRow icon={MessageCircleIcon} title="Sätze der Lektion" sub={`${learned(u.sg.ids)} / ${u.sg.ids.length} Sätze`} done={learned(u.sg.ids) === u.sg.ids.length} onClick={() => go("group", u.sg!.id)} />
        )}
        <NavRow icon={MessagesSquareIcon} title={u.dialog.title} sub="Dialog hören, lesen und verstehen" done={!!done["d:" + u.n]} data-a="dialog" onClick={() => actions.openDialog(u.n)} />
        {u.n >= 5 && <>
          <SectionTitle>Für die B1-Prüfung</SectionTitle>
          <NavRow icon={GraduationCapIcon} title="Prüfungstraining" sub={`Lesen, Schreiben, Sprechen wie im DELE B1 · ${["r", "w", "s"].filter(p => done[`x:${u.n}:${p}`]).length} / 3 erledigt`} done={["r", "w", "s"].every(p => done[`x:${u.n}:${p}`])} data-a="exam" onClick={() => go("exam", u.n)} />
        </>}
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
