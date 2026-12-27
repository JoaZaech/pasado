import { useCallback, useEffect, useRef, useState } from "react"
import { ExternalLinkIcon, HeartIcon, PlayIcon } from "lucide-react"

import { Page, TopBar } from "@/components/app/common"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Spinner } from "@/components/ui/spinner"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { E, actions, listening } from "@/lib/engine"
import { Rec, type Taste } from "@/lib/logic"
import { cn } from "@/lib/utils"

// Both lists are files of this site, refreshed every day by tools/videos.cjs and tools/podcasts.cjs.
function useList<T>(file: string) {
  const [data, setData] = useState<T | null | "error">(null)
  useEffect(() => {
    let live = true
    fetch(file).then(r => (r.ok ? r.json() : Promise.reject())).then(d => { if (live) setData(d) }, () => { if (live) setData("error") })
    return () => { live = false }
  }, [file])
  return data
}
const Loading = ({ failed }: { failed: boolean }) => failed ? (
  <Empty>
    <EmptyHeader>
      <EmptyTitle>Liste nicht geladen</EmptyTitle>
      <EmptyDescription>Dafür brauchst du Internet. Versuch es gleich noch einmal.</EmptyDescription>
    </EmptyHeader>
  </Empty>
) : <Spinner className="mx-auto mt-10 size-6" />
const FILTER = "h-10 flex-1 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary aria-pressed:hover:text-primary-foreground"

// ---------- short videos ----------
type Videos = { channels: { name: string; kind: "learn" | "native" }[]; videos: [string, number][] }
const SEEN = "pasado.seen"
const readSeen = (): string[] => { try { const a = JSON.parse(localStorage.getItem(SEEN) || "[]"); return Array.isArray(a) ? a.filter(x => typeof x === "string") : [] } catch { return [] } }
const YT = "https://www.youtube-nocookie.com"

export function VideosView() {
  const data = useList<Videos>("videos.json")
  const [kind, setKind] = useState("all")
  return (
    <div className="flex h-svh flex-col">
      <TopBar title="Videos auf Spanisch" right={<Badge variant="secondary" className="mr-2 tabular-nums" data-heard-today="">heute {listening().today} Min</Badge>} />
      <div className="mx-auto w-full max-w-md px-4 py-2">
        <ToggleGroup value={[kind]} onValueChange={v => { if (v[0]) setKind(v[0]) }} variant="outline" className="w-full" aria-label="Welche Videos">
          <ToggleGroupItem value="all" className={FILTER}>Alle</ToggleGroupItem>
          <ToggleGroupItem value="learn" className={FILTER}>Für Lernende</ToggleGroupItem>
          <ToggleGroupItem value="native" className={FILTER}>Original</ToggleGroupItem>
        </ToggleGroup>
      </div>
      {data && data !== "error" ? <Feed key={kind} data={data} kind={kind} /> : <Loading failed={data === "error"} />}
    </div>
  )
}

// The feed learns from you (js/recommend.js): how much of a video you watch, what you skip, what you like.
const TASTE = "pasado.taste", LIKED = "pasado.liked"
const readJson = <T,>(key: string, ok: (v: unknown) => boolean, empty: T): T => { try { const v = JSON.parse(localStorage.getItem(key) || "null"); return ok(v) ? v : empty } catch { return empty } }
const readTaste = () => readJson<Taste>(TASTE, v => !!v && typeof v === "object" && !Array.isArray(v), {})
const readLiked = () => readJson<string[]>(LIKED, Array.isArray, []).filter(x => typeof x === "string")
const store = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* storage blocked: nothing is remembered */ } }

// Adds videos to the end of the queue until it holds `n`: each one chosen with what is known at that moment.
function extend(queue: number[], n: number, data: Videos, kind: string, taste: Taste, seen: Set<string>) {
  const q = queue.slice(), skip = new Set(seen)
  q.forEach(k => skip.add(data.videos[k][0]))
  while (q.length < n) {
    const k = Rec.pick(data.videos, data.channels, taste, skip, q.map(i => data.videos[i][1]), kind)
    if (k < 0) break
    q.push(k); skip.add(data.videos[k][0])
  }
  return q
}

// An endless column of videos, one per screen, chosen as you scroll.
function Feed({ data, kind }: { data: Videos; kind: string }) {
  const taste = useRef<Taste>(null as unknown as Taste), seen = useRef<Set<string>>(null as unknown as Set<string>)
  const [queue, setQueue] = useState(() => extend([], 3, data, kind, readTaste(), new Set(readSeen())))
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [liked, setLiked] = useState(readLiked)
  const box = useRef<HTMLDivElement>(null)
  const watch = useRef({ secs: 0, duration: 0 }) // of the video on screen
  const likedRef = useRef(liked)
  useEffect(() => { likedRef.current = liked }, [liked])
  useEffect(() => { taste.current = readTaste(); seen.current = new Set(readSeen()) }, [])

  // Which video fills the screen; the next ones are chosen before you get there.
  useEffect(() => {
    const io = new IntersectionObserver(es => {
      for (const e of es) if (e.isIntersecting) {
        const i = Number((e.target as HTMLElement).dataset.i)
        setAt(i); setQueue(q => (q.length >= i + 3 ? q : extend(q, i + 3, data, kind, taste.current, seen.current)))
      }
    }, { root: box.current, threshold: 0.6 })
    box.current?.querySelectorAll("[data-i]").forEach(el => io.observe(el))
    return () => io.disconnect()
  }, [queue.length, data, kind])

  const current = queue.length ? data.videos[queue[Math.min(at, queue.length - 1)]] : null
  const id = current?.[0] || "", channel = current ? data.channels[current[1]]?.name || "" : ""
  // Count the seconds a video really plays.
  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => { watch.current.secs++ }, 1000)
    return () => clearInterval(t)
  }, [playing])
  // Moving on: book the time, and let the recommender learn from how long you stayed.
  useEffect(() => {
    if (!id) return
    seen.current.add(id); store(SEEN, [...seen.current].slice(-3000))
    return () => {
      const { secs, duration } = watch.current
      watch.current = { secs: 0, duration: 0 }; setPlaying(false)
      actions.watched(secs)
      taste.current = Rec.learn(taste.current, channel, secs, duration, likedRef.current.includes(id)); store(TASTE, taste.current)
    }
  }, [id, channel])
  const setDuration = useCallback((d: number) => { watch.current.duration = d }, []) // stable: the player listener depends on it
  const like = (vid: string) => setLiked(l => { const next = l.includes(vid) ? l.filter(x => x !== vid) : [...l, vid].slice(-2000); store(LIKED, next); return next })

  if (!queue.length) return <p className="p-4 text-center text-muted-foreground">Keine Videos in dieser Auswahl.</p>
  return (
    <div ref={box} data-feed="" className="min-h-0 flex-1 snap-y snap-mandatory overflow-y-scroll overscroll-contain">
      {queue.map((k, i) => {
        const [vid, c] = data.videos[k]
        return (
          <section key={i} data-i={i} className="flex h-full snap-start snap-always items-center justify-center px-2 pb-2">
            <Clip
              id={vid} channel={data.channels[c]?.name || ""} active={i === at} liked={liked.includes(vid)} onLike={() => like(vid)}
              onPlaying={setPlaying} onDuration={setDuration}
            />
          </section>
        )
      })}
    </div>
  )
}

// One video. A layer over the player takes the touches, so a swipe scrolls the feed instead of ending up in YouTube.
function Clip({ id, channel, active, liked, onLike, onPlaying, onDuration }: {
  id: string; channel: string; active: boolean; liked: boolean; onLike: () => void; onPlaying: (on: boolean) => void; onDuration: (secs: number) => void
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [state, setState] = useState(-1) // YouTube's player state: 1 playing, 2 paused
  const [direct, setDirect] = useState(false) // autoplay refused: let the next tap reach the player itself
  const timer = useRef(0), now = useRef(-1) // the player state as the timer will find it
  const send = (func: string) => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), YT)

  useEffect(() => {
    if (!active) return
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== YT || e.source !== frame.current?.contentWindow) return
      try {
        const info = JSON.parse(e.data)?.info
        if (typeof info?.duration === "number" && info.duration > 0) onDuration(info.duration)
        if (typeof info?.playerState === "number") { now.current = info.playerState; setState(info.playerState); onPlaying(info.playerState === 1); if (info.playerState === 1) setDirect(false) }
      } catch { /* not for us */ }
    }
    window.addEventListener("message", onMessage)
    return () => { window.removeEventListener("message", onMessage); clearTimeout(timer.current); now.current = -1; setState(-1); setDirect(false) }
  }, [active, onPlaying, onDuration])

  const tap = () => {
    if (!active) return
    if (state === 1) return send("pauseVideo")
    send("playVideo")
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => { if (now.current !== 1) setDirect(true) }, 1500)
  }
  return (
    <div className="relative aspect-[9/16] h-full max-w-full overflow-hidden rounded-xl border bg-muted">
      {active ? (
        <iframe
          ref={frame} title={`Video von ${channel}`} lang="es" className="size-full"
          // YouTube refuses to play without a referrer, and this page sends none by default.
          referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture"
          src={`${YT}/embed/${id}?autoplay=1&playsinline=1&loop=1&playlist=${id}&rel=0&controls=0&hl=es&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`}
          onLoad={() => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), YT)}
        />
      ) : <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" className="size-full object-cover" />}
      <button
        type="button" data-a="clip" aria-label={state === 1 ? "Pause" : "Abspielen"} onClick={tap}
        className={cn("absolute inset-0 flex items-center justify-center", direct && "pointer-events-none")}
      >
        {active && state === 2 && <span className="rounded-full bg-background/80 p-4"><PlayIcon className="size-8" /></span>}
      </button>
      <Badge variant="secondary" className="pointer-events-none absolute bottom-3 left-3 max-w-[65%] truncate">{channel}</Badge>
      <Button
        variant="secondary" size="icon-lg" data-a="like" aria-pressed={liked} aria-label="Gefällt mir: mehr davon zeigen" onClick={onLike}
        className="absolute right-3 bottom-3 size-11 rounded-full"
      >
        <HeartIcon className={cn(liked && "fill-primary text-primary")} />
      </Button>
      {direct && <p className="pointer-events-none absolute inset-x-3 top-3 rounded-md bg-background/90 p-2 text-center text-sm">Tippe auf das Video, um es zu starten.</p>}
    </div>
  )
}

// ---------- podcasts ----------
type Podcasts = { shows: { name: string; level: "easy" | "mid" | "native"; note: string }[]; episodes: [number, string, string, number, number, string][] }
const LEVEL = { easy: "Leicht", mid: "Mittel", native: "Original" }

export function PodcastsView() {
  const data = useList<Podcasts>("podcasts.json")
  const [level, setLevel] = useState("all")
  const { done } = E.store
  return (
    <>
      <TopBar title="Podcasts" />
      <Page>
        <p className="text-sm text-muted-foreground">Zum Hören nebenbei. Eine Folge öffnet sich auf der Seite des Podcasts; hake ab, was du gehört hast.</p>
        <ToggleGroup value={[level]} onValueChange={v => { if (v[0]) setLevel(v[0]) }} variant="outline" className="w-full" aria-label="Niveau">
          <ToggleGroupItem value="all" className={FILTER}>Alle</ToggleGroupItem>
          <ToggleGroupItem value="easy" className={FILTER}>Leicht</ToggleGroupItem>
          <ToggleGroupItem value="mid" className={FILTER}>Mittel</ToggleGroupItem>
          <ToggleGroupItem value="native" className={FILTER}>Original</ToggleGroupItem>
        </ToggleGroup>
        {!data || data === "error" ? <Loading failed={data === "error"} /> : (
          <Accordion>
            {data.shows.map((s, si) => {
              if (level !== "all" && s.level !== level) return null
              const eps = data.episodes.filter(e => e[0] === si)
              const heard = eps.filter(e => done["p:" + e[1]]).length
              return (
                <AccordionItem key={s.name} value={s.name}>
                  <AccordionTrigger data-a="show">
                    <span className="flex flex-col gap-1 text-left">
                      <span className="flex flex-wrap items-center gap-2 font-medium">{s.name}<Badge variant="outline">{LEVEL[s.level]}</Badge></span>
                      <span className="text-sm font-normal text-muted-foreground">{s.note} · {heard} / {eps.length} gehört</span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="flex flex-col gap-3">
                    {eps.map(([, id, title, day, min, url]) => (
                      <div key={id} className="flex items-start gap-3">
                        <Checkbox className="mt-1" checked={!!done["p:" + id]} onCheckedChange={() => actions.toggleDone("p:" + id, min)} aria-label={`Gehört: ${title}`} data-heard="" />
                        <div className="min-w-0 flex-1">
                          <a href={url} target="_blank" rel="noopener noreferrer" lang="es" className={cn("font-medium underline-offset-4 hover:underline", done["p:" + id] && "text-muted-foreground line-through")}>
                            {title} <ExternalLinkIcon className="inline size-3.5 align-baseline" /><span className="sr-only"> (öffnet in neuem Fenster)</span>
                          </a>
                          <p className="text-sm text-muted-foreground">{new Date(day * 864e5).toLocaleDateString("de-DE")}{min > 0 && ` · ${min} Min`}</p>
                        </div>
                      </div>
                    ))}
                  </AccordionContent>
                </AccordionItem>
              )
            })}
          </Accordion>
        )}
      </Page>
    </>
  )
}
