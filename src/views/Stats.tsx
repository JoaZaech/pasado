import type { ComponentType } from "react"
import {
  BookOpenIcon, BrainIcon, CircleCheckIcon, ClockIcon, CogIcon, CompassIcon, FlameIcon, GemIcon, GraduationCapIcon, LibraryIcon, MedalIcon, MessageCircleIcon,
  MessagesSquareIcon, MicIcon, SparklesIcon, SproutIcon, StarIcon, TargetIcon, TrophyIcon, WrenchIcon, ZapIcon,
} from "lucide-react"
import { Bar, BarChart, LabelList, XAxis } from "recharts"

import { Page, Ring, SectionTitle, TabBar, TabTitle } from "@/components/app/common"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, type ChartConfig } from "@/components/ui/chart"
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"
import { ACH, E, ITEMS, course, goalXp, learned, listening, level, levelFloor, state, streakNow } from "@/lib/engine"
import { Core } from "@/lib/logic"
import type { CardState } from "@/lib/types"
import { cn } from "@/lib/utils"

const ACH_ICON: Record<string, ComponentType<{ className?: string }>> = {
  flame: FlameIcon, trophy: TrophyIcon, gem: GemIcon, sprout: SproutIcon, book: BookOpenIcon, library: LibraryIcon, cap: GraduationCapIcon, cog: CogIcon,
  wrench: WrenchIcon, clock: ClockIcon, message: MessageCircleIcon, mic: MicIcon, brain: BrainIcon, check: CircleCheckIcon, compass: CompassIcon, medal: MedalIcon,
  drama: MessagesSquareIcon, star: StarIcon, sparkles: SparklesIcon, target: TargetIcon, zap: ZapIcon,
}
const KINDS = [["v", "Wörter"], ["k", "Verbformen im Satz"], ["s", "Sätze"], ["c", "Entscheidungen"]] as const
const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"]
const WEEKS = 14
// Activity level 0-4 -> fill; one hue, darker means more.
const HEAT = ["bg-muted", "bg-primary/25", "bg-primary/50", "bg-primary/75", "bg-primary"]
const chartConfig = { n: { label: "Wiederholungen", color: "var(--chart-1)" } } satisfies ChartConfig

function Tiles({ items }: { items: [string | number, string][] }) {
  return (
    <div className={cn("grid gap-2", items.length === 4 ? "grid-cols-4" : "grid-cols-3")}>
      {items.map(([n, l]) => (
        <Card key={l} size="sm">
          <CardHeader className="px-3">
            <CardTitle className="text-xl tabular-nums">{n}</CardTitle>
            <CardDescription className="text-xs">{l}</CardDescription>
          </CardHeader>
        </Card>
      ))}
    </div>
  )
}

export function StatsView() {
  const { store } = E
  const t = Core.today(), all = [...ITEMS.keys()], sts = all.map(state).filter((s): s is CardState => !!s)
  const lv = level(store.xp), lo = levelFloor(lv), hi = levelFloor(lv + 1)
  const dow = new Date().getDay()
  const forecast = Array.from({ length: 7 }, (_, i) => ({ day: i === 0 ? "heute" : DAYS[(dow + i) % 7], n: sts.filter(s => (i === 0 ? s.d <= t : s.d === t + i)).length }))
  const cells: number[] = []
  for (let i = WEEKS * 7 - 1; i >= 0; i--) { const h = store.hist[t - i]; cells.push(h ? Math.min(4, 1 + Math.floor((h.xp / goalXp()) * 3)) : 0) }
  const heard = listening(), cs = course()
  const tot = Object.values(store.hist).reduce((a, h) => ({ n: a.n + h.n, ok: a.ok + h.ok }), { n: 0, ok: 0 })
  const got = ACH.filter(a => store.ach[a.name]).length
  return (
    <>
      <Page tabs>
        <TabTitle>Dein Fortschritt</TabTitle>
        <Item variant="outline">
          <ItemMedia><Ring pct={(store.xp - lo) / (hi - lo)} className="size-14 text-base">{lv}</Ring></ItemMedia>
          <ItemContent>
            <ItemTitle>Level {lv}</ItemTitle>
            <ItemDescription>{store.xp} XP gesamt · noch {hi - store.xp} XP bis Level {lv + 1}</ItemDescription>
          </ItemContent>
        </Item>
        <Tiles items={[[streakNow(), streakNow() === 1 ? "Tag in Folge" : "Tage in Folge"], [store.streak.best, "Rekord"], [`${tot.n ? Math.round((tot.ok / tot.n) * 100) : 0}%`, "richtig"]]} />
        <SectionTitle>Dein Weg zu B1</SectionTitle>
        <Progress value={Math.round(cs.solid * 100)} data-b1="">
          <ProgressLabel>Sitzt sicher</ProgressLabel>
          <ProgressValue>{() => `${Math.round(cs.solid * 100)} % von ${cs.total} Karten`}</ProgressValue>
        </Progress>
        <p className="text-sm text-muted-foreground">Kennengelernt: {Math.round(cs.met * 100)} %. „Sitzt“ heißt: so oft richtig, dass die nächste Wiederholung erst in einer Woche oder später kommt. Für die B1-Prüfung brauchst du dazu Lesen, Hören, Schreiben und Sprechen: siehe Prüfungstraining in den Lektionen.</p>
        <SectionTitle>Spanisch gehört</SectionTitle>
        <Tiles items={[[`${heard.week} Min`, "Videos, 7 Tage"], [heard.total >= 120 ? `${(heard.total / 60).toFixed(1).replace(".", ",")} Std` : `${heard.total} Min`, "Videos und Podcasts"], [`≈ ${heard.words.toLocaleString("de-DE")}`, "gehörte Wörter"]]} />
        <p className="text-sm text-muted-foreground" data-heard-note="">Geschätzt mit 130 Wörtern pro Minute. Podcasts zählen, sobald du eine Folge abhakst.</p>

        <SectionTitle>Was du kannst</SectionTitle>
        {KINDS.map(([k, label]) => {
          const ids = all.filter(id => ITEMS.get(id)!.k === k), n = learned(ids)
          return (
            <Progress key={k} value={ids.length ? Math.round((n / ids.length) * 100) : 0}>
              <ProgressLabel>{label}</ProgressLabel>
              <ProgressValue>{() => `${n} / ${ids.length}`}</ProgressValue>
            </Progress>
          )
        })}

        <SectionTitle>Wie sicher sitzt es</SectionTitle>
        <Tiles items={[
          [all.length - sts.length, "Neu"], [sts.filter(s => s.i < 7).length, "Lernend"],
          [sts.filter(s => s.i >= 7 && s.i < 21).length, "Gefestigt"], [sts.filter(s => s.i >= 21).length, "Sicher"],
        ]} />

        <SectionTitle>Wiederholungen in den nächsten 7 Tagen</SectionTitle>
        <ChartContainer config={chartConfig} className="aspect-auto h-40 w-full">
          <BarChart accessibilityLayer data={forecast} margin={{ top: 20, left: 4, right: 4 }}>
            <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={6} />
            <Bar dataKey="n" fill="var(--color-n)" radius={4} isAnimationActive={false}>
              <LabelList dataKey="n" position="top" className="fill-foreground" fontSize={12} />
            </Bar>
          </BarChart>
        </ChartContainer>

        <SectionTitle>Aktivität der letzten {WEEKS} Wochen</SectionTitle>
        <div role="img" aria-label="Lernaktivität pro Tag, rechts unten ist heute" className="grid grid-flow-col grid-rows-7 gap-1">
          {cells.map((c, i) => <span key={i} className={cn("aspect-square rounded-sm", HEAT[c])} />)}
        </div>
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          weniger {HEAT.map(h => <span key={h} className={cn("size-3 rounded-sm", h)} />)} mehr · rechts unten ist heute
        </p>

        <SectionTitle>Erfolge ({got} / {ACH.length})</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          {ACH.map(a => {
            const AchIcon = ACH_ICON[a.icon], on = !!store.ach[a.name]
            return (
              <Item key={a.name} variant={on ? "outline" : "muted"} size="xs">
                <ItemMedia variant="icon"><AchIcon className={on ? "text-primary" : "opacity-40"} /></ItemMedia>
                <ItemContent>
                  <ItemTitle>{a.name}<span className="sr-only">{on ? " (erreicht)" : " (noch offen)"}</span></ItemTitle>
                  <ItemDescription className="line-clamp-none">{a.desc}</ItemDescription>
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
