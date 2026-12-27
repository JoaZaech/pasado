// Pasado engine: storage, catalogue, spaced-repetition sessions, navigation, speech and sound.
/* eslint-disable @typescript-eslint/no-explicit-any -- browser speech APIs are untyped and backups are untrusted JSON */
// It is a plain module with one mutable state; React reads it through useEngine() and re-renders on emit().
import { useSyncExternalStore } from "react"
import { toast } from "sonner"
import DATA from "@/data/data.js"
import { Fit, Conj, Core } from "@/lib/logic"
import type {
  CardState, CItem, CtxEntry, KItem, ExKind, Feedback, Group, Item, QueueEntry, SentEntry, Session, SItem, Store, Task, Tense, Tile, Unit, VItem, VocabEntry,
} from "@/lib/types"

export const { VERBS, TENSES, PRONOUNS, conjugate, isIrregular } = Conj
export const TENSE_KEYS = Object.keys(TENSES) as Tense[]
const rand = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)]
export function shuffle<T>(src: T[]): T[] {
  const a = src.slice()
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
// Coerces to a number inside [lo, hi]; anything else becomes the default.
const num = (v: unknown, d: number, lo = 0, hi = 1e7) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Math.min(hi, Math.max(lo, Number(v))) : d)

// ---------- change notification ----------
let version = 0
const listeners = new Set<() => void>()
export function emit() { version++; listeners.forEach(l => l()) }
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
export const useEngine = () => useSyncExternalStore(subscribe, () => version)

// ---------- storage ----------
const KEY = "pasado.v1"
const DEFAULTS = { vos: false, tts: true, mic: true, sfx: true }
// Everything is coerced: a backup file is untrusted input.
export function load(raw?: unknown): Store {
  let s = raw as Record<string, any> | null | undefined
  if (!s) try { s = JSON.parse(localStorage.getItem(KEY) || "null") } catch { /* corrupt: start fresh */ }
  if (!s || typeof s.items !== "object" || s.items === null || Array.isArray(s.items)) s = { items: {} }
  const items: Store["items"] = {}
  const soon = Core.today() + 366 // an interval is at most 365 days, so no real card is due later
  for (const [id, v] of Object.entries(s.items as Record<string, any>))
    if (v && typeof v === "object" && id.length < 80 && id !== "__proto__")
      items[id] = { i: num(v.i, 1, 0, 365), e: num(v.e, 2.5, 1.3, 3), r: num(v.r, 0, 0, 1e4), l: num(v.l, 0, 0, 1e4), d: num(v.d, 0, 0, soon) }
  const st = s.settings || {}
  const settings = { min: [5, 10, 15].includes(st.min) ? st.min : 10 } as Store["settings"]
  for (const k of ["vos", "tts", "mic", "sfx"] as const) settings[k] = typeof st[k] === "boolean" ? st[k] : DEFAULTS[k]
  const hist: Store["hist"] = {}
  for (const [d, h] of Object.entries((s.hist || {}) as Record<string, any>))
    if (h && typeof h === "object" && /^\d{4,6}$/.test(d)) hist[d] = { xp: num(h.xp, 0), n: num(h.n, 0), ok: num(h.ok, 0), t: num(h.t, 0, 0, 86400), tn: num(h.tn, 0), v: num(h.v, 0, 0, 86400) }
  const flags = (o: unknown) => Object.fromEntries(Object.entries((o || {}) as Record<string, unknown>).filter(([k]) => k.length < 80).map(([k, v]) => [k, num(v, 1)]))
  return {
    items, settings, hist, xp: num(s.xp, 0), done: flags(s.done), ach: flags(s.ach),
    streak: { last: num(s.streak?.last, 0), count: num(s.streak?.count, 0), best: num(s.streak?.best, 0), freeze: num(s.streak?.freeze, 0, 0, 2) },
    gift: num(s.gift, 0),
    newDay: { day: num(s.newDay?.day, 0), count: num(s.newDay?.count, 0) },
    best: { match: num(s.best?.match, 0) },
  }
}
let warned = false
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(E.store)); warned = false; return true }
  catch { if (!warned) { warned = true; toast.error("Fortschritt konnte nicht gespeichert werden (Speicher voll oder blockiert).") } return false }
}

type DialogState = { n: number; shown: Set<number>; ans: Record<number, number>; playing: number | null }
type MatchCard = { id: string; t: string; lang: "es" | "de" }
type MatchState = { cards: MatchCard[]; sel: number | null; gone: Set<number>; miss: number[] | null; t0: number; secs: number; timer: number; won: boolean; record?: boolean }
export type View = "home" | "practice" | "stats" | "more" | "unit" | "dialog" | "session" | "summary" | "match" | "verbs" | "verb" | "dict" | "grammar" | "page" | "settings" | "help" | "videos" | "podcasts" | "group" | "exam"
export const TABS: View[] = ["home", "practice", "stats", "more"]

// The one mutable state object.
export const E = {
  store: load(),
  view: "home" as View,
  param: null as any,
  tab: "home" as View,
  S: null as Session | null,
  D: null as DialogState | null,
  M: null as MatchState | null,
}

// ---------- catalogue ----------
export const ITEMS = new Map<string, Item>()
export const GROUPS: Group[] = []
export const BY_VERB: Record<string, string[]> = {}
export const CTX: Record<string, CtxEntry[]> = {}
const addGroup = (g: Group) => { GROUPS.push(g); return g }
export const group = (id: string) => GROUPS.find(g => g.id === id)
export const gapRe = (form: string) => new RegExp(`(?<![\\p{L}])${String(form).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "iu")
export const tokens = (es: string) => Core.norm(es).split(" ")

for (const it of [...DATA.ctx, ...DATA.sent.flatMap(g => g.items.filter(i => i.verb))] as CtxEntry[])
  (CTX[it.verb + ":" + it.tense] ||= []).push(it)

// Base verbs are vocabulary too; their example is a real sentence from the context pool.
const baseVerbs: VocabEntry[] = VERBS.map(([es, de]) => {
  const c = (CTX[es + ":pres"] || CTX[es + ":indef"] || [])[0]
  return c ? { es, de, ex: c.es, exDe: c.de, w: c.form } : { es, de }
})
const VOCAB_ES = new Set<string>()
for (const g of [{ topic: "verbos-base", title: "Die wichtigsten Verben", kind: "verb" as const, unit: undefined, items: baseVerbs }, ...DATA.vocab]) {
  const grp = addGroup({ id: "v:" + g.topic, k: "v", pos: g.kind, title: g.title, unit: g.unit, ids: [] })
  for (const it of g.items) {
    const id = "v:" + it.es
    if (ITEMS.has(id)) continue
    ITEMS.set(id, { id, k: "v", g: grp.id, ...it })
    grp.ids.push(id); VOCAB_ES.add(Core.norm(it.es))
  }
}
for (const t of TENSE_KEYS) {
  const grp = addGroup({ id: "k:" + t, k: "k", title: TENSES[t].es, sub: TENSES[t].de, ids: [] })
  for (const [inf, de] of VERBS) {
    if (!CTX[inf + ":" + t]) continue // a verb form is only ever practised inside a sentence
    const id = "k:" + inf + ":" + t
    ITEMS.set(id, { id, k: "k", g: grp.id, inf, de, tense: t })
    grp.ids.push(id);
    (BY_VERB[inf] ||= []).push(id)
  }
}
function addSentence(it: SentEntry, grp: Group) {
  const id = "s:" + it.es
  if (ITEMS.has(id)) return
  ITEMS.set(id, { id, k: "s", g: grp.id, ...it })
  grp.ids.push(id)
  if (it.verb) (BY_VERB[it.verb] ||= []).push(id)
}
for (const g of DATA.sent) {
  const grp = addGroup({ id: "s:" + g.group, k: "s", title: g.title, unit: g.unit, ids: [] })
  g.items.forEach(it => addSentence(it, grp))
}
if (DATA.contrast.length) {
  const grp = addGroup({ id: "c", k: "c", title: "Welche Form passt?", sub: "Indefinido oder Imperfecto, ser oder estar, por oder para", ids: [] })
  for (const it of DATA.contrast) { const id = "c:" + it.es; ITEMS.set(id, { id, k: "c", g: "c", ...it }); grp.ids.push(id) }
}

// Course units: vocab groups (own + reused thematic ones), a sentence group, grammar notes, a dialogue.
export const UNITS: Unit[] = DATA.units.map(u => {
  const sg = group("s:u" + String(u.n).padStart(2, "0"))
  if (sg) for (const l of u.dialog.lines) if (tokens(l.es).length >= 3 && tokens(l.es).length <= 12) addSentence({ es: l.es, de: l.de }, sg)
  const vgs = GROUPS.filter(g => g.k === "v" && (g.unit === u.n || u.uses.includes(g.id.slice(2))))
  return { ...u, vgs, sg, ids: vgs.flatMap(g => g.ids).concat(sg ? sg.ids : []), cards: [] as string[] }
})
export const unitOf = (n: number) => UNITS.find(u => u.n === n)

// Order in which unseen cards are introduced: unit by unit, and inside a unit words, verb forms and sentences interleaved.
const roundRobin = (lists: string[][]) => {
  const out: string[] = []
  for (let i = 0; lists.some(l => i < l.length); i++) for (const l of lists) if (i < l.length) out.push(l[i])
  return out
}
const idsOf = (id: string) => (group(id) || { ids: [] as string[] }).ids
export const NEW_ORDER = (() => {
  const out: string[] = [], used = new Set<string>()
  const push = (id: string) => { if (!used.has(id)) { used.add(id); out.push(id) } }
  const mix = (v: string[], k: string[], s: string[], c: string[]) => {
    const lists = { v, k, s, c }, pos = { v: 0, k: 0, s: 0, c: 0 }
    const pattern = ["v", "k", "s", "v", "c", "v", "k", "s"] as const
    const total = v.length + k.length + s.length + c.length
    for (let i = 0, n = 0; n < total; i++) { const kind = pattern[i % pattern.length]; if (pos[kind] < lists[kind].length) { push(lists[kind][pos[kind]++]); n++ } }
  }
  const kq = Object.fromEntries(TENSE_KEYS.map(t => [t, idsOf("k:" + t).slice()])) as Record<Tense, string[]>
  // Contrast drills come with the unit that teaches them, not in file order.
  const drillUnit = (c: CItem) => c.unit || (c.options.some(o => /^(por|para)$/i.test(o)) ? 20
    : c.options.every(o => /^(soy|eres|es|somos|son|estoy|estás|está|estamos|están|era|eran|estaba|estaban|fue|estuvo|ser|estar)$/i.test(o)) ? 3
    : c.options.some(o => /^(he|has|ha|hemos|han) /i.test(o)) ? 9 : 7)
  const cq = idsOf("c").slice().sort((x, y) => drillUnit(ITEMS.get(x) as CItem) - drillUnit(ITEMS.get(y) as CItem))
  const fq = idsOf("frases").slice() // everyday conversation phrases: a few with every unit
  const active: Tense[] = []
  for (const u of UNITS) {
    const from = out.length
    for (const t of u.tenses) if (!active.includes(t)) active.push(t)
    // The core path: about 70 cards a unit, so the course can be finished in months, not years. What is left
    // of the unit's words and sentences stays optional and comes after the last unit (see below).
    const take = (t: Tense, n: number) => kq[t].slice(0, n)
    const forms = roundRobin(u.tenses.map(t => take(t, 12))).slice(0, 10)
      .concat(roundRobin(active.filter(t => !u.tenses.includes(t)).map(t => take(t, 6))).slice(0, 4))
    for (const id of forms) { const q = kq[(ITEMS.get(id) as KItem).tense]; q.splice(q.indexOf(id), 1) }
    const drills = cq.filter(id => drillUnit(ITEMS.get(id) as CItem) <= u.n).slice(0, 6)
    for (const id of drills) cq.splice(cq.indexOf(id), 1)
    const words = roundRobin(u.vgs.map(g => g.ids)).filter(id => !used.has(id)).slice(0, 30)
    mix(words, forms, (u.sg ? u.sg.ids : []).filter(id => !used.has(id)).slice(0, 17).concat(fq.splice(0, 3)), drills)
    u.cards = out.slice(from)
  }
  mix(roundRobin(GROUPS.filter(g => g.k === "v").map(g => g.ids)).filter(id => !used.has(id)),
    roundRobin(TENSE_KEYS.map(t => idsOf("k:" + t))).filter(id => !used.has(id)),
    roundRobin(GROUPS.filter(g => g.k === "s").map(g => g.ids)).filter(id => !used.has(id)), cq)
  return out
})()

// Every form of a verb -> its name, to tell "wrong tense" from "typo".
const formCache: Record<string, Map<string, string>> = {}
export function formsOf(inf: string) {
  if (formCache[inf]) return formCache[inf]
  const m = new Map<string, string>()
  for (const t of TENSE_KEYS) for (const p of Conj.persons(t)) { const f = conjugate(inf, t, p); if (!m.has(f)) m.set(f, `${TENSES[t].es}, ${PRONOUNS[p]}`) }
  return (formCache[inf] = m)
}
// The vos form (Argentina, Uruguay) for the two tenses where it differs from tú.
export function voseo(inf: string, tense: Tense) {
  if (tense !== "pres" && tense !== "imp") return null
  const base = inf.replace(/se$/, ""), stem = base.slice(0, -2), end = base.slice(-2).replace("í", "i")
  if (tense === "pres") return ({ ser: "sos", ir: "vas", haber: "has", estar: "estás", ver: "ves", dar: "das" } as Record<string, string>)[base] || stem + { ar: "ás", er: "és", ir: "ís" }[end]
  return ({ ir: "andá", ser: "sé" } as Record<string, string>)[base] || stem + { ar: "á", er: "é", ir: "í" }[end]
}
export const personsFor = (t: Tense, all?: boolean) => Conj.persons(t).filter(p => all || p !== 4 || E.store.settings.vos)

// ---------- speech, sound, effects ----------
export const hasTTS = "speechSynthesis" in window
const SR: (new () => any) | undefined = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
export const hasSR = !!SR
let voice: SpeechSynthesisVoice | null = null
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter(v => /^es/i.test(v.lang))
  for (const pref of ["es-MX", "es_MX", "es-US", "es_US", "es-419", "es"]) { const v = vs.find(x => x.lang.startsWith(pref)); if (v) { voice = v; return } }
}
if (hasTTS) { pickVoice(); speechSynthesis.addEventListener("voiceschanged", pickVoice) }
export const canSpeak = () => hasTTS && E.store.settings.tts
export const ttsOn = () => canSpeak() && !E.S?.noTts
export const micOn = () => hasSR && E.store.settings.mic && !E.S?.noMic
export function speak(text: string, slow?: boolean, onend?: () => void) {
  if (!canSpeak()) { onend?.(); return }
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(String(text).replace(/_+/g, " ").replace(/\//g, ", "))
  u.lang = voice ? voice.lang : "es-MX"
  if (voice) u.voice = voice
  u.rate = slow ? 0.7 : 0.95
  if (onend) u.onend = onend
  speechSynthesis.speak(u)
}
// Speak a little later, but only if the same task is still on screen.
export const speakSoon = (c: Task, text: string) => setTimeout(() => { if (E.S && E.S.cur === c && E.view === "session" && !c.answered) speak(text) }, 180)

let audio: AudioContext | null = null
function beep(notes: number[][]) { // [[freq, start, dur]]
  if (!E.store.settings.sfx) return
  try {
    audio ||= new (window.AudioContext || (window as any).webkitAudioContext)()
    for (const [f, at, dur] of notes) {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at
      o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur + 0.02)
    }
  } catch { /* no audio: stay silent */ }
}
const SFX = { ok: [[660, 0, .12], [880, .09, .16]], slip: [[520, 0, .18]], bad: [[220, 0, .25]], win: [[523, 0, .14], [659, .12, .14], [784, .24, .14], [1047, .36, .3]] }
export function confetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
  const box = document.createElement("div"); box.className = "confetti"; box.setAttribute("aria-hidden", "true")
  for (let i = 0; i < 36; i++) {
    const p = document.createElement("i")
    p.style.cssText = `left:${Math.random() * 100}%;background:var(--chart-${1 + (i % 5)});animation-delay:${Math.random() * .6}s;animation-duration:${1.6 + Math.random()}s`
    box.appendChild(p)
  }
  document.body.appendChild(box); setTimeout(() => box.remove(), 3200)
}

// ---------- progress, XP, achievements ----------
export const TASKS: Record<number, number> = { 5: 12, 10: 24, 15: 36 }
export const state = (id: string): CardState | undefined => E.store.items[id]
export const learned = (ids: string[]) => ids.filter(id => state(id)).length
// "Sitzt": answered right often enough that the next review is a week or more away.
export const solid = (ids: string[]) => ids.filter(id => (state(id)?.i ?? 0) >= 7).length
// The whole course from unit 1 to 24, with verb forms and contrast drills: how much you have met and how much sits.
export function course() {
  const ids = UNITS.flatMap(u => u.cards), n = ids.length || 1
  return { total: ids.length, met: learned(ids) / n, solid: solid(ids) / n }
}
// The unit you are working on: the first with cards you have not met.
export const currentUnit = () => UNITS.find(u => learned(u.cards) < u.cards.length)
export const dueIds = () => { const t = Core.today(); return [...ITEMS.keys()].filter(id => { const s = state(id); return s && s.d <= t }) }
const newToday = () => (E.store.newDay.day === Core.today() ? E.store.newDay.count : 0)
export const goalXp = () => (TASKS[E.store.settings.min] || 24) * 5
export const todayHist = () => E.store.hist[Core.today()] || { xp: 0, n: 0, ok: 0, t: 0, tn: 0, v: 0 }
// Time: the daily goal is minutes of active practice, measured per task (a task left open counts 90 seconds at most).
export const goalMin = () => E.store.settings.min
export const minToday = () => Math.floor(todayHist().t / 60)
export function secPerTask() { // your own pace once there is enough of it, else a typical 20 seconds
  let t = 0, n = 0
  for (const h of Object.values(E.store.hist)) if (h.tn > 0) { t += h.t; n += h.tn }
  return n >= 20 ? Math.min(60, Math.max(8, t / n)) : 20
}
const goalTasks = () => Math.round((goalMin() * 60) / secPerTask())
// Listening: seconds of video watched (measured while it plays) plus the minutes of the podcast episodes ticked off.
// A ticked episode is stored in `done` with its length in minutes.
export function listening() {
  const t = Core.today(), days = Object.entries(E.store.hist)
  const video = (from: number) => days.reduce((s, [d, h]) => s + (+d >= from ? h.v : 0), 0) / 60
  const podcasts = Object.entries(E.store.done).reduce((s, [k, v]) => s + (k.startsWith("p:") ? v : 0), 0)
  const total = video(0) + podcasts
  return { today: Math.round(video(t)), week: Math.round(video(t - 6)), podcasts, total: Math.round(total), words: Math.round((total * 130) / 100) * 100 } // about 130 words a minute
}
// Tasks still to come: a card you have never seen costs about two, its introduction and the task.
export const remaining = (S: Session) => S.queue.slice(S.idx).reduce((n, q) => n + (!state(q.it.id) && !q.retry ? 2 : 1), 0)
// Tasks a chosen set becomes: up to four verb forms are drilled with several sentences each (see actions.practice).
export const practiceSize = (ids: string[]) => ids.length > 4 ? ids.length : ids.reduce((n, id) => {
  const it = ITEMS.get(id); if (it?.k !== "k") return n + 1
  const sentences = (CTX[it.inf + ":" + it.tense] || []).length
  return n + Math.min(4, sentences || 1) + Math.max(0, personsFor(it.tense).length - new Set(CTX[it.inf + ":" + it.tense].map(x => x.person)).size)
}, 0)
export const estimate = (tasks: number) => Math.max(1, Math.round((tasks * secPerTask()) / 60))
export const level = (xp: number) => 1 + Math.floor(Math.sqrt(xp / 150))
export const levelFloor = (l: number) => 150 * (l - 1) * (l - 1)
// The streak is alive if you practised today or yesterday, or missed one day and still hold a streak shield.
export const streakNow = () => { const k = E.store.streak, gap = Core.today() - k.last; return gap <= 1 || (gap === 2 && k.freeze > 0) ? k.count : 0 }
export const streakAtRisk = () => streakNow() > 0 && E.store.streak.last < Core.today()
// The last seven days, oldest first: 2 goal reached, 1 practised, 0 nothing.
export const week = () => Array.from({ length: 7 }, (_, i) => {
  const d = Core.today() - 6 + i, h = E.store.hist[d]
  return { d, level: !h || (!h.n && !h.xp) ? 0 : h.t >= goalMin() * 60 ? 2 : 1 }
})
function addXp(n: number, answered?: boolean, ok?: boolean) {
  const h = (E.store.hist[Core.today()] = todayHist())
  h.xp += n; E.store.xp += n
  if (answered) { h.n++; if (ok) h.ok++ }
}
// Returns whether a shield was spent on a missed day.
function touchStreak() {
  const t = Core.today(), k = E.store.streak
  if (k.last === t) return false
  let shield = false
  const gap = t - k.last
  if (gap === 1) k.count++
  else if (gap === 2 && k.freeze > 0 && k.count > 0) { k.freeze--; k.count++; shield = true } // a shield covers the missed day
  else k.count = 1
  k.last = t; k.best = Math.max(k.best, k.count)
  if (k.count % 7 === 0 && k.freeze < 2) k.freeze++ // a new shield for every full week
  if (shield && !E.S) toast.success("Serie gerettet: Ein Serienschutz hat den verpassten Tag überbrückt.")
  return shield
}
// Once a day, when the minutes are done: a surprise of varying size.
function dailyGift() {
  const t = Core.today()
  if (E.store.gift === t || todayHist().t < goalMin() * 60) return
  const bonus = rand([10, 10, 15, 15, 20, 20, 25, 30, 50, 100])
  E.store.gift = t; E.S!.gift = bonus; E.S!.xp += bonus; addXp(bonus)
}
export const unitPct = (u: Unit) => (u.cards.length ? learned(u.cards) / u.cards.length : 0)
const kindCount = (k: string) => [...ITEMS.values()].filter(i => i.k === k && state(i.id)).length
export type Achievement = { icon: string; name: string; desc: string; test: () => boolean }
const ach = (icon: string, name: string, desc: string, test: () => boolean): Achievement => ({ icon, name, desc, test })
export const ACH: Achievement[] = [
  ach("flame", "Dranbleiber", "3 Tage in Folge", () => E.store.streak.best >= 3),
  ach("flame", "Eine Woche", "7 Tage in Folge", () => E.store.streak.best >= 7),
  ach("flame", "Zwei Wochen", "14 Tage in Folge", () => E.store.streak.best >= 14),
  ach("trophy", "Ein Monat", "30 Tage in Folge", () => E.store.streak.best >= 30),
  ach("gem", "Hundert Tage", "100 Tage in Folge", () => E.store.streak.best >= 100),
  ach("sprout", "Erste Wörter", "25 Vokabeln gelernt", () => kindCount("v") >= 25),
  ach("book", "Wortsammler", "100 Vokabeln gelernt", () => kindCount("v") >= 100),
  ach("book", "Wortschatz 500", "500 Vokabeln gelernt", () => kindCount("v") >= 500),
  ach("library", "Wortschatz 1000", "1000 Vokabeln gelernt", () => kindCount("v") >= 1000),
  ach("cap", "Wortschatz 2000", "2000 Vokabeln gelernt", () => kindCount("v") >= 2000),
  ach("cog", "Verbformen", "50 Verbformen im Satz gelernt", () => kindCount("k") >= 50),
  ach("wrench", "Verbmeister", "300 Verbformen gelernt", () => kindCount("k") >= 300),
  ach("clock", "Zeitreisender", "In jeder Zeit eine Form gelernt", () => TENSE_KEYS.every(t => idsOf("k:" + t).some(id => state(id)))),
  ach("message", "Satzbauer", "100 Sätze gelernt", () => kindCount("s") >= 100),
  ach("mic", "Erzähler", "400 Sätze gelernt", () => kindCount("s") >= 400),
  ach("brain", "Langzeitgedächtnis", "100 Karten mit Abstand über 3 Wochen", () => Object.values(E.store.items).filter(s => s.i >= 21).length >= 100),
  ach("check", "Erste Lektion", "Eine Lektion zu 80 % gelernt", () => UNITS.some(u => unitPct(u) >= .8)),
  ach("compass", "A2 gefestigt", "Alle A2-Lektionen zu 80 %", () => UNITS.some(u => u.level === "A2") && UNITS.filter(u => u.level === "A2").every(u => unitPct(u) >= .8)),
  ach("medal", "Kurs durchgearbeitet", "Alle Lektionen zu 80 % kennengelernt", () => UNITS.length > 0 && UNITS.every(u => unitPct(u) >= .8)),
  ach("medal", "B1-Stoff sitzt", "80 % des ganzen Kurses sitzen sicher", () => course().solid >= .8),
  ach("drama", "Zuhörer", "5 Dialoge abgeschlossen", () => Object.keys(E.store.done).filter(k => k.startsWith("d:")).length >= 5),
  ach("star", "1000 XP", "Insgesamt 1000 XP", () => E.store.xp >= 1000),
  ach("sparkles", "10 000 XP", "Insgesamt 10 000 XP", () => E.store.xp >= 10000),
  ach("target", "Volltreffer", "Eine Runde ohne Fehler (10+ Aufgaben)", () => !!E.store.done.perfect),
  ach("zap", "Blitzmerker", "Paare finden unter 30 Sekunden", () => E.store.best.match > 0 && E.store.best.match <= 30),
]
function newAchievements() {
  const out: string[] = []
  for (const a of ACH) if (!E.store.ach[a.name] && a.test()) { E.store.ach[a.name] = Core.today(); out.push(a.name) }
  return out
}
// Achievements earned outside a session are announced right away.
function announce() { for (const name of newAchievements()) toast.success("Neuer Erfolg: " + name) }

// ---------- sessions ----------
// Today's lesson, cut to the minutes left of the daily goal: first what is due for review, then the next
// new cards of the course in textbook order. A new card takes about twice as long as a review.
export function buildDaily(extra: boolean) {
  const left = Math.max(extra ? 3 : goalMin() - minToday(), 2)
  const n = Math.min(60, Math.max(6, Math.round((left * 60) / secPerTask())))
  const due = dueIds().sort((a, b) => state(a)!.d - state(b)!.d).slice(0, n)
  // New cards fill the time the reviews leave, at most half a lesson's worth of them per day.
  const room = Math.floor((n - due.length) / 2)
  const want = extra ? Math.max(room, 3) : Math.max(0, Math.min(room, Math.ceil(goalTasks() / 2) - newToday()))
  return due.concat(NEW_ORDER.filter(id => !state(id)).slice(0, want))
}
const markKnown = (id: string, days: number) => { E.store.items[id] = { i: days, e: 2.5, r: 3, l: 0, d: Core.today() + days } }
// What today's lesson holds, for the start page.
export function dailyPlan(ids: string[]) {
  const fresh = ids.filter(id => !state(id))
  const groups = [...new Set(fresh.map(id => group(ITEMS.get(id)!.g)!))]
  const unit = UNITS.find(u => fresh.some(id => u.ids.includes(id)))
  return { review: ids.length - fresh.length, fresh: fresh.length, unit, topics: groups.slice(0, 2).map(g => g.title) }
}
// Focus lesson: due first, then unseen in order, then whatever comes up soonest.
export function buildFocus(ids: string[], n: number) {
  const t = Core.today()
  const due = ids.filter(id => { const s = state(id); return s && s.d <= t })
  const fresh = ids.filter(id => !state(id))
  const rest = ids.filter(id => { const s = state(id); return s && s.d > t }).sort((a, b) => state(a)!.d - state(b)!.d)
  return due.concat(fresh, rest).slice(0, n)
}
export const hardIds = () => [...ITEMS.keys()].filter(id => { const s = state(id); return s && (s.l >= 2 || s.e < 2) }).sort((a, b) => state(b)!.l - state(a)!.l)
export function start(kind: Session["kind"], ids: string[], title: string) {
  ids = ids.filter(id => ITEMS.has(id))
  if (!ids.length) return
  // The daily lesson reviews first and then adds the new cards in course order; everything else is mixed.
  const order = kind === "daily" ? shuffle(ids.filter(id => state(id))).concat(ids.filter(id => !state(id))) : kind === "ordered" ? ids : shuffle(ids)
  E.S = { kind, title, queue: order.map(id => ({ it: ITEMS.get(id)!, retry: 0 })), idx: 0, right: 0, total: ids.length, fresh: 0, xp: 0, combo: 0, secs: 0, ach: [] }
  go("session", null, E.view === "summary" || E.view === "session")
}

const weighted = (opts: [ExKind, number, boolean?][]) => rand(opts.flatMap(([name, w, ok]) => (ok === false ? [] : Array<ExKind>(w).fill(name))))
function pickEx(it: Item): ExKind {
  const r = state(it.id)?.r ?? 0
  if (it.k === "c") return "choice"
  if (it.k === "k") return "kcloze" // always typed: picking a form from a list teaches nothing
  if (it.k === "v") {
    if (!it.ex) return r < 2 ? "mcRev" : "type"
    if (r === 0) return "mc"
    if (r === 1) return "mcRev"
    return weighted([["vgap", 5], ["type", 2, it.es.split(" ").length > 1], ["vlisten", 2, ttsOn()], ["read", 2, micOn()]])
  }
  if (r === 0 && tokens(it.es).length <= 12) return "tiles"
  if (r <= 1) return it.form ? "cloze" : weighted([["type", 2], ["listen", 2, ttsOn()]])
  return weighted([["cloze", 3, !!it.form], ["type", 2], ["listen", 2, ttsOn()], ["speak", 3, micOn()]])
}
const VERB_WORDS = [...ITEMS.values()].filter((o): o is VItem => o.k === "v" && Fit.known(o as VItem))
// Everything random about a task is decided once, here, so re-renders never reshuffle it.
function prepare(c: Task) {
  const it = c.it
  c.opts = undefined; c.pool = undefined; c.chosen = undefined; c.picked = undefined
  if (c.ex === "mc" || c.ex === "mcRev") {
    const v = it as VItem
    // In a sentence gap the wrong choices should be the same kind of word, so each can take the form the gap needs.
    const pool = group(it.g)!.ids.map(id => ITEMS.get(id) as VItem).filter(o => o.id !== it.id && o.de !== v.de)
    const kind = (o: VItem) => (Fit.isVerb(o) ? 2 : /^(el|la|los|las) /.test(o.es) ? 1 : 0)
    let alike = c.ex === "mc" ? shuffle(pool.filter(o => kind(o) === kind(v))) : []
    if (c.ex === "mc" && kind(v) === 2) { // verbs: only ones that can be conjugated reliably, from other topics too if needed
      alike = alike.filter(Fit.known)
      if (alike.length < 3) alike = alike.concat(shuffle(VERB_WORDS.filter(o => o.id !== it.id && o.de !== v.de && !alike.includes(o)))).slice(0, 3)
    }
    c.opts = shuffle([it as Item].concat(alike.concat(shuffle(pool.filter(o => !alike.includes(o)))).slice(0, 3)))
  }
  if (c.ex === "choice") c.opts = shuffle((it as CItem).options)
  if (c.ex === "tiles") {
    const words = tokens((it as SItem).es)
    const extra = shuffle([...new Set(group(it.g)!.ids.filter(id => id !== it.id).flatMap(id => tokens((ITEMS.get(id) as SItem).es)))].filter(w => !words.includes(w))).slice(0, 3)
    c.pool = shuffle(words.concat(extra)).map((w, i) => ({ w, i })); c.chosen = []
  }
}

// The persons of a verb form that no sentence asks for (all of them if every person has one).
function barePersons(it: KItem) {
  const all = personsFor(it.tense), have = new Set(CTX[it.inf + ":" + it.tense].map(x => x.person))
  const open = all.filter(p => !have.has(p))
  return open.length ? open : all
}
function next() {
  const S = E.S!
  if (S.idx >= S.queue.length) return finishSession()
  const q = S.queue[S.idx], it = q.it
  const isNew = !state(it.id) && !q.retry
  const c: Task = (S.cur = { q, it, ex: pickEx(it), intro: isNew && (it.k === "v" || it.k === "k"), answered: false, t0: Date.now() })
  // A verb form that already sits is sometimes asked bare, for a person its sentences do not cover:
  // otherwise one card would only ever train the two or three persons that have a sentence.
  if (it.k === "k" && !c.intro && (q.person !== undefined || ((state(it.id)?.r ?? 0) >= 2 && Math.random() < 1 / 3))) {
    c.ex = "kform"; c.person = q.person ?? rand(barePersons(it))
  } else if (it.k === "k") {
    const pool = CTX[it.inf + ":" + it.tense].filter(x => E.store.settings.vos || x.person !== 4)
    // A sentence comes back only when all others of this round are used up.
    const used = (S.usedCtx ||= new Set())
    let open = pool.filter(x => !used.has(x.es))
    if (!open.length) { pool.forEach(x => used.delete(x.es)); open = pool }
    c.ctx = rand(open); used.add(c.ctx.es)
    // The introduction shows another sentence and person than the task, so the answer is not given away.
    if (c.intro) c.example = rand(pool.filter(x => x.es !== c.ctx!.es && x.person !== c.ctx!.person))
  }
  prepare(c)
  emit()
  window.scrollTo(0, 0)
}

function applyGrade(it: Item, q: number) {
  const S = E.S!, t = Core.today(), st = state(it.id)
  if (st && st.d > t && q > 0) return // practised early and got it right: keep the schedule
  if (!st) { S.fresh++; if (S.kind === "daily") E.store.newDay = { day: t, count: newToday() + 1 } }
  E.store.items[it.id] = Core.grade(st, q, t)
}

const PRAISE = ["¡Muy bien!", "¡Correcto!", "¡Perfecto!", "¡Eso es!", "¡Genial!"]
// q: 0 wrong, 1 slip, 2 right
function finish(q: number, fb: Feedback = {}) {
  const S = E.S!, c = S.cur!
  if (c.answered) return
  const st = state(c.it.id)
  c.answered = true; c.result = q; c.fb = fb; c.listening = false
  if (rec) rec.abort() // a late speech result must not grade the next task
  c.title = q === 2 ? rand(PRAISE) : q === 1 ? "Fast richtig" : "Noch nicht ganz"
  c.undo = { item: st ? { ...st } : undefined, newDay: { ...E.store.newDay }, fresh: S.fresh, xp: S.xp, storeXp: E.store.xp, hist: { ...todayHist() }, combo: S.combo, right: S.right }
  if (!c.q.retry) { applyGrade(c.it, q); if (q > 0) S.right++ }
  S.combo = q > 0 ? S.combo + 1 : 0
  const gain = (c.q.retry ? (q > 0 ? 3 : 0) : [2, 6, 10][q]) + (q > 0 && S.combo % 5 === 0 ? 5 : 0)
  S.xp += gain; addXp(gain, !c.q.retry, q > 0)
  const secs = Math.min(90, Math.max(1, Math.round((Date.now() - (c.t0 || Date.now())) / 1000)))
  S.secs += secs; const day = E.store.hist[Core.today()]; day.t += secs; day.tn++
  if (touchStreak()) S.froze = true // the day counts from the first task, also when the round is left early
  if (q === 0 && c.q.retry < 2) { // come back to it a few tasks later
    c.requeued = { it: c.it, retry: c.q.retry + 1 }
    S.queue.splice(Math.min(S.idx + 4, S.queue.length), 0, c.requeued)
  }
  save(); beep(SFX[(["bad", "slip", "ok"] as const)[q]])
  emit()
  if (fb.expected && ttsOn() && c.ex !== "speak" && c.ex !== "read") speak(fb.expected)
}
function finishSession() {
  const S = E.S!
  if (touchStreak()) E.S!.froze = true
  dailyGift()
  if (S.total >= 10 && S.right === S.total) E.store.done.perfect = 1
  S.ach = newAchievements()
  save(); beep(SFX.win); confetti()
  go("summary", null, true)
}

const hasWords = (text: string, part: string) => (" " + Core.norm(text) + " ").includes(" " + Core.norm(part) + " ")
let rec: any = null

// Everything the session screen can do.
export const session = {
  introDone() { E.S!.cur!.intro = false; emit() },
  // "Kenne ich schon": file the card far ahead without a task, and take the next new card instead.
  known() {
    const S = E.S!, c = S.cur!
    if (!c.intro || state(c.it.id)) return
    markKnown(c.it.id, 30)
    const queued = new Set(S.queue.map(q => q.it.id))
    const more = NEW_ORDER.find(id => !state(id) && !queued.has(id))
    if (more && S.kind === "daily") { S.queue.push({ it: ITEMS.get(more)!, retry: 0 }) }
    save(); S.idx++; next()
  },
  next() { E.S!.idx++; next() },
  // "I was right": undo the wrong grade, then grade as right without showing the sheet again.
  override() {
    const S = E.S!, c = S.cur!, u = c.undo!
    if (u.item) E.store.items[c.it.id] = u.item; else delete E.store.items[c.it.id]
    E.store.newDay = u.newDay; S.fresh = u.fresh; S.xp = u.xp; E.store.xp = u.storeXp; E.store.hist[Core.today()] = { ...u.hist, t: todayHist().t, tn: todayHist().tn }; S.combo = u.combo; S.right = u.right
    if (c.requeued) S.queue.splice(S.queue.indexOf(c.requeued), 1)
    c.requeued = null
    if (!c.q.retry) { applyGrade(c.it, 2); S.right++ }
    S.combo++
    const gain = c.q.retry ? 3 : 10
    S.xp += gain; addXp(gain, !c.q.retry, true)
    save(); S.idx++; next()
  },
  pick(i: number) {
    const c = E.S!.cur!, it = c.it, o = c.opts![i]
    if (c.answered) return
    c.picked = i
    if (c.ex === "choice") { const x = it as CItem; return finish(o === x.answer ? 2 : 0, { expected: x.es.replace("___", x.answer), de: x.de, note: x.why }) }
    const v = it as VItem
    finish(o === it ? 2 : 0, { expected: v.ex || v.es, de: `${v.es} = ${v.de}` })
  },
  // Which option is the right one (for colouring after the answer).
  isRight(o: Item | string) {
    const c = E.S!.cur!
    return c.ex === "choice" ? o === (c.it as CItem).answer : o === c.it
  },
  typed(val: string) {
    const c = E.S!.cur!, it = c.it
    if (!val.trim() || c.answered) return
    if (c.ex === "kform") {
      const k = it as KItem, p = c.person!, form = conjugate(k.inf, k.tense, p)
      let r = Core.check(val, form, true)
      if (r.q < 2 && p === 1 && voseo(k.inf, k.tense) === Core.norm(val)) { toast.info(`„${Core.norm(val)}“ ist vos, in Argentinien richtig. Hier ist die tú-Form gefragt.`); return }
      const other = r.q < 2 && formsOf(k.inf).get(Core.norm(val))
      if (other) r = { q: 0, note: `„${Core.norm(val)}“ ist ${other}.` }
      return finish(r.q, { expected: form, de: `${PRONOUNS[p]} · ${k.inf} (${k.de}) · ${TENSES[k.tense].es}`, note: r.note, table: r.q === 0 ? { inf: k.inf, tense: k.tense, person: p } : undefined })
    }
    if (c.ex === "kcloze" || (c.ex === "cloze" && (it as SItem).verb)) {
      const x = (c.ctx || it) as CtxEntry, inf = it.k === "k" ? it.inf : x.verb
      let r = Core.check(val, x.form.toLowerCase(), true)
      if (r.q < 2 && x.person === 1 && voseo(inf, x.tense) === Core.norm(val)) { // not graded: right in Argentina
        toast.info(`„${Core.norm(val)}“ ist vos, in Argentinien richtig. Hier ist die tú-Form gefragt.`); return
      }
      const other = r.q < 2 && formsOf(inf).get(Core.norm(val))
      if (other) r = { q: 0, note: `„${Core.norm(val)}“ ist ${other}.` } // a real form, just not this one
      return finish(r.q, { expected: x.es, de: x.de, note: r.note, table: r.q === 0 ? { inf, tense: x.tense, person: x.person } : undefined })
    }
    if (c.ex === "cloze") { const s = it as SItem; const r = Core.check(val, s.form!, true); return finish(r.q, { expected: s.es, de: s.de, note: r.note, override: true }) }
    if (c.ex === "vgap" || c.ex === "vlisten") {
      const v = it as VItem
      let r = Core.check(val, v.w!)
      if (r.q === 1 && VOCAB_ES.has(Core.norm(val))) r = { q: 0 } // close to it, but a different word
      return finish(r.q, { expected: v.ex, de: `${v.es} = ${v.de}`, note: r.note, override: true })
    }
    const x = it as VItem | SItem
    let r = Core.check(val, x.es)
    if (r.q === 1 && it.k === "v" && VOCAB_ES.has(Core.norm(val))) r = { q: 0 }
    if (r.q === 1 && it.k === "s" && it.form && !hasWords(val, it.form)) r = { q: 0 } // the slip is in the verb form: that is the point of the sentence
    finish(r.q, { expected: x.es, de: x.de, note: r.note, override: true, alt: x.alt })
  },
  tile(t: Tile) { const c = E.S!.cur!; if (!c.answered && !c.chosen!.includes(t)) { c.chosen!.push(t); emit() } },
  untile(t: Tile) { const c = E.S!.cur!; if (!c.answered) { c.chosen = c.chosen!.filter(x => x !== t); emit() } },
  checkTiles() { const c = E.S!.cur!, s = c.it as SItem; finish(c.chosen!.map(t => t.w).join(" ") === Core.norm(s.es) ? 2 : 0, { expected: s.es, de: s.de, override: true }) },
  speechTarget() {
    const c = E.S!.cur!
    if (c.ex === "read") { const v = c.it as VItem; return { target: v.ex!, de: v.exDe!, key: v.w } }
    const s = c.it as SItem
    return { target: s.es, de: s.de, key: s.form }
  },
  mic() {
    const c = E.S!.cur!
    if (rec) { rec.abort(); return }
    if (!SR) return
    const { target, de, key } = session.speechTarget()
    let got = false
    const r = (rec = new SR())
    r.lang = "es-MX"; r.maxAlternatives = 3; r.interimResults = false
    c.listening = true; c.heard = "Ich höre zu …"; emit()
    r.onresult = (e: any) => {
      got = true
      if (E.S?.cur !== c || c.answered) return
      const best = [...e.results[0]].map((a: any) => ({ a: a.transcript as string, s: Core.speechScore(a.transcript, target) })).sort((x, y) => y.s - x.s)[0]
      const keyOk = !key || (" " + Core.stripAcc(Core.norm(best.a)) + " ").includes(" " + Core.stripAcc(Core.norm(key)) + " ")
      c.tries = (c.tries || 0) + 1
      if (best.s >= 0.8 && keyOk) finish(best.s === 1 ? 2 : 1, { expected: target, de, note: best.s < 1 ? `Gehört: „${best.a}“` : "" })
      else { c.heard = `Gehört: „${best.a}“. Versuch es nochmal.`; emit() }
    }
    r.onerror = (e: any) => {
      got = true
      c.heard = e.error === "not-allowed" || e.error === "service-not-allowed" ? "Mikrofon ist nicht erlaubt. Erlaube es im Browser oder tippe stattdessen."
        : e.error === "network" ? "Spracherkennung braucht Internet. Tippe stattdessen." : e.error === "aborted" ? "" : "Nichts verstanden. Versuch es nochmal."
      emit()
    }
    r.onend = () => { if (rec === r) rec = null; c.listening = false; if (!got) c.heard = "Nichts gehört. Versuch es nochmal."; emit() }
    try { r.start() } catch { rec = null; c.listening = false; c.heard = "Spracherkennung nicht verfügbar. Tippe stattdessen."; emit() }
  },
  giveUp() { const { target, de } = session.speechTarget(); finish(0, { expected: target, de, override: true }) },
  // Can't speak / can't listen right now: switch this task to typing and skip such tasks for the rest of the round.
  noMic() { const S = E.S!, c = S.cur!; if (c.answered) return; S.noMic = true; if (rec) rec.abort(); c.ex = c.ex === "read" ? "vgap" : "type"; prepare(c); emit() },
  noTts() { const S = E.S!, c = S.cur!; if (c.answered) return; S.noTts = true; if (hasTTS) speechSynthesis.cancel(); c.ex = c.ex === "vlisten" ? "vgap" : "type"; prepare(c); emit() },
}

// ---------- navigation ----------
function leave() {
  if (hasTTS) speechSynthesis.cancel()
  if (rec) rec.abort()
  if (E.M?.timer) { clearInterval(E.M.timer); E.M.timer = 0 }
}
export function go(v: View, p?: unknown, replace?: boolean) {
  leave()
  E.view = v; E.param = p ?? null
  if (TABS.includes(v)) { E.tab = v; E.S = null; history.replaceState(null, "") }
  else if (replace) history.replaceState({ v, p: E.param }, "")
  else history.pushState({ v, p: E.param }, "")
  if (v === "session") next(); else { emit(); window.scrollTo(0, 0) }
}
window.addEventListener("popstate", () => {
  leave()
  const st = history.state as { v?: View; p?: unknown } | null
  const usable = (v: View) => (v === "session" || v === "summary" ? !!E.S : v === "dialog" ? !!E.D : v !== "match")
  if (st?.v && usable(st.v)) { E.view = st.v; E.param = st.p ?? null } else { E.view = E.tab; E.param = null }
  if (E.view !== "session" && E.view !== "summary") E.S = null
  emit(); window.scrollTo(0, 0)
})
export const back = () => { if ((history.state as { v?: View } | null)?.v) history.back(); else go(E.tab) }
history.replaceState(null, "")

// ---------- actions outside a session ----------
export const actions = {
  // The daily lesson. Before new cards of a unit, its next unread explanation comes first: page 1 at the
  // start of the unit, page 2 after a third, page 3 after two thirds.
  daily(extra: boolean) {
    const ids = buildDaily(extra), u = dailyPlan(ids).unit
    if (u) {
      const i = u.grammar.findIndex((_, i) => !E.store.done[`g:${u.n}:${i}`])
      if (i >= 0 && unitPct(u) >= i / 3 - 0.001) {
        E.store.done[`g:${u.n}:${i}`] = 1; addXp(10); save()
        return go("page", { u: u.n, i, then: extra ? "extra" : "daily" })
      }
    }
    start("daily", ids, "Heute")
  },
  focus: (gid: string) => { const g = group(gid); if (g) start("focus", buildFocus(g.ids, 15), g.title) },
  // One verb through its tenses in the order the course teaches them.
  focusVerb(inf: string) {
    const ids = buildFocus(BY_VERB[inf] || [], 20).sort((a, b) => TENSE_KEYS.indexOf((ITEMS.get(a) as KItem).tense) - TENSE_KEYS.indexOf((ITEMS.get(b) as KItem).tense))
    start("ordered", ids, inf)
  },
  toggleDone(key: string, value = 1) { if (E.store.done[key]) delete E.store.done[key]; else E.store.done[key] = Math.max(1, value); save(); emit() },
  watched(secs: number) { if (secs > 0) { (E.store.hist[Core.today()] = todayHist()).v += Math.min(600, secs); save(); emit() } },
  // Exactly the chosen cards. A short choice of verb forms is drilled with several sentences per form.
  practice(ids: string[], title: string) {
    ids = ids.filter(id => ITEMS.has(id))
    if (!ids.length) return
    start("focus", ids, title)
    if (ids.length > 4) return
    const extra: QueueEntry[] = []
    for (const id of ids) {
      const it = ITEMS.get(id)!
      if (it.k === "k") for (let i = 1; i < Math.min(4, CTX[it.inf + ":" + it.tense].length); i++) extra.push({ it, retry: 1 }) // repeats do not move the schedule
      if (it.k === "k" && new Set(CTX[it.inf + ":" + it.tense].map(x => x.person)).size < personsFor(it.tense).length) for (const person of barePersons(it)) extra.push({ it, retry: 1, person }) // and the persons no sentence covers
    }
    E.S!.queue.push(...shuffle(extra)); emit()
  },
  hard: () => start("focus", hardIds().slice(0, 20), "Schwierige Karten"),
  unitMix: (n: number) => { const u = unitOf(n); if (u) start("focus", buildFocus(NEW_ORDER.filter(id => u.ids.includes(id)), 20), u.title) },
  // "Das kann ich schon": every card of the unit you have not met counts as known. They come back as
  // reviews spread over the next weeks, so what you do not know after all shows up.
  skipUnit(n: number) {
    const u = unitOf(n); if (!u) return
    const fresh = u.cards.filter(id => !state(id))
    fresh.forEach((id, i) => markKnown(id, 7 + (i % 28)))
    for (let i = 0; i < u.grammar.length; i++) E.store.done[`g:${n}:${i}`] = 1
    save(); emit(); toast.success(`${fresh.length} Karten als bekannt markiert. Sie kommen in den nächsten Wochen zur Kontrolle wieder.`)
  },
  unitGrammar(n: number, i: number) {
    const k = `g:${n}:${i}`
    if (!E.store.done[k]) { E.store.done[k] = 1; addXp(10); touchStreak(); save() }
    go("page", { u: n, i })
  },
  openDialog(n: number) { E.D = { n, shown: new Set(), ans: {}, playing: null }; go("dialog") },
  toggleLine(i: number) { const D = E.D!; if (D.shown.has(i)) D.shown.delete(i); else D.shown.add(i); emit() },
  playDialog(i = 0) {
    const D = E.D
    if (!D) return
    const lines = unitOf(D.n)!.dialog.lines
    if (E.view !== "dialog" || i >= lines.length) { D.playing = null; emit(); return }
    D.playing = i; emit()
    speak(lines[i].es, false, () => { if (E.D === D && D.playing === i) actions.playDialog(i + 1) })
  },
  stopDialog() { if (E.D) { E.D.playing = null; if (hasTTS) speechSynthesis.cancel(); emit() } },
  answerDialog(i: number, j: number) {
    const D = E.D!, q = unitOf(D.n)!.dialog.questions[i]
    if (D.ans[i] != null) return
    D.ans[i] = j; beep(SFX[q.options[j] === q.answer ? "ok" : "bad"]); emit()
  },
  finishDialog() {
    const k = "d:" + E.D!.n, first = !E.store.done[k]
    E.store.done[k] = 1; addXp(first ? 30 : 5); touchStreak(); announce(); save(); beep(SFX.win)
    if (first) confetti()
    back()
  },
  newMatch() {
    if (E.M?.timer) clearInterval(E.M.timer)
    const pool = [...ITEMS.values()].filter((i): i is VItem => i.k === "v")
    const known = pool.filter(i => state(i.id))
    const six: VItem[] = []
    for (const it of shuffle(known.length >= 6 ? known : pool)) { if (!six.some(o => o.de === it.de)) six.push(it); if (six.length === 6) break }
    const M: MatchState = (E.M = {
      cards: shuffle(six.flatMap(it => [{ id: it.id, t: it.es, lang: "es" as const }, { id: it.id, t: it.de, lang: "de" as const }])),
      sel: null, gone: new Set(), miss: null, t0: Date.now(), secs: 0, timer: 0, won: false,
    })
    M.timer = window.setInterval(() => { M.secs = Math.round((Date.now() - M.t0) / 1000); emit() }, 1000)
    emit()
  },
  matchCard(i: number) {
    const M = E.M!, a = M.sel
    if (M.gone.has(i)) return
    if (a == null || a === i) { M.sel = a === i ? null : i; M.miss = null; return emit() }
    const x = M.cards[a], y = M.cards[i]
    if (x.id === y.id && x.lang !== y.lang) {
      M.gone.add(a); M.gone.add(i); M.sel = null; M.miss = null; beep(SFX.ok)
      speak(x.lang === "es" ? x.t : y.t)
      if (M.gone.size === M.cards.length) {
        clearInterval(M.timer); M.timer = 0; M.won = true; M.secs = Math.round((Date.now() - M.t0) / 1000)
        M.record = !E.store.best.match || M.secs < E.store.best.match
        if (M.record) E.store.best.match = M.secs
        addXp(15); touchStreak(); announce(); save(); beep(SFX.win); confetti()
      }
    } else { M.miss = [a, i]; M.sel = null; beep(SFX.bad) }
    emit()
  },
  setSetting<K extends keyof Store["settings"]>(k: K, v: Store["settings"][K]) { E.store.settings[k] = v; save(); emit() },
  exportBackup() {
    const a = document.createElement("a")
    a.href = URL.createObjectURL(new Blob([JSON.stringify(E.store)], { type: "application/json" }))
    a.download = `pasado-sicherung-${new Date().toISOString().slice(0, 10)}.json`; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  },
  // Returns the parsed backup, or null if the file is not one.
  async readBackup(f: File): Promise<{ items: Record<string, unknown> } | null> {
    try {
      if (f.size > 2_000_000) return null // a real backup is far smaller
      const s = JSON.parse(await f.text())
      return s && typeof s.items === "object" && s.items !== null && !Array.isArray(s.items) ? s : null
    } catch { return null }
  },
  // Keeps only cards this app knows; puts the old progress back if the new one cannot be stored.
  restore(s: unknown) {
    const old = E.store, next = load(s)
    for (const id of Object.keys(next.items)) if (!ITEMS.has(id)) delete next.items[id]
    E.store = next
    const ok = save()
    if (!ok) E.store = old
    emit()
    return ok
  },
  reset() { E.store = load({ items: {}, settings: E.store.settings }); save(); emit() },
}

export function dictSearch(query: string) {
  const q = Core.stripAcc(query.trim().toLowerCase())
  if (q.length < 2) return null
  return [...ITEMS.values()].filter((i): i is VItem => i.k === "v" && (Core.stripAcc(i.es.toLowerCase()).includes(q) || i.de.toLowerCase().includes(q) || Core.stripAcc((i.alt || "").toLowerCase()).includes(q))).slice(0, 60)
}

// Dev only: tools/autoplay.js (a robot that plays sessions) needs the raw content.
if (import.meta.env.DEV) Object.assign(window, { DATA, E })
