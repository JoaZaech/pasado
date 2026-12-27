export type Tense = "pres" | "prog" | "indef" | "imperf" | "perf" | "plus" | "fut" | "cond" | "imp" | "subj" | "futp"

export type VocabEntry = { es: string; de: string; ex?: string; exDe?: string; w?: string; alt?: string }
export type SentEntry = { es: string; de: string; form?: string; hint?: string; verb?: string; tense?: Tense; person?: number; alt?: string }
export type CtxEntry = { es: string; de: string; form: string; verb: string; tense: Tense; person: number }
export type ContrastEntry = { es: string; de: string; options: string[]; answer: string; why?: string; unit?: number }
export type DialogLine = { who: string; es: string; de: string }
export type UnitData = {
  n: number; title: string; es: string; level: "A2" | "B1"; goals: string[]
  grammar: { title: string; html: string }[]; uses: string[]; tenses: Tense[]
  dialog: { title: string; lines: DialogLine[]; questions: { q: string; options: string[]; answer: string }[] }
}
export type Data = {
  vocab: { topic: string; title: string; kind: "noun" | "adj" | "verb" | "other"; unit?: number; items: VocabEntry[] }[]
  sent: { group: string; title: string; unit?: number; items: SentEntry[] }[]
  ctx: CtxEntry[]
  contrast: ContrastEntry[]
  units: UnitData[]
}

export type Kind = "v" | "k" | "s" | "c"
export type VItem = VocabEntry & { id: string; k: "v"; g: string }
export type KItem = { id: string; k: "k"; g: string; inf: string; de: string; tense: Tense }
export type SItem = SentEntry & { id: string; k: "s"; g: string }
export type CItem = ContrastEntry & { id: string; k: "c"; g: string }
export type Item = VItem | KItem | SItem | CItem
export type Group = { id: string; k: Kind; title: string; sub?: string; pos?: string; unit?: number; ids: string[] }
export type Unit = UnitData & { vgs: Group[]; sg?: Group; ids: string[]; cards: string[] } // ids: its words and sentences; cards: everything dealt with it

export type CardState = { i: number; e: number; r: number; l: number; d: number }
export type Settings = { min: 5 | 10 | 15; vos: boolean; tts: boolean; mic: boolean; sfx: boolean }
export type Store = {
  items: Record<string, CardState>
  settings: Settings
  hist: Record<string, { xp: number; n: number; ok: number; t: number; tn: number; v: number }> // t: seconds of active practice over tn tasks, v: seconds of video watched
  xp: number
  done: Record<string, number>
  ach: Record<string, number>
  streak: { last: number; count: number; best: number; freeze: number } // freeze: missed days it survives (0 to 2)
  gift: number // day of the last daily surprise
  newDay: { day: number; count: number }
  best: { match: number }
}

export type ExKind = "mc" | "mcRev" | "vgap" | "vlisten" | "read" | "choice" | "kcloze" | "kform" | "cloze" | "type" | "listen" | "speak" | "tiles"
export type Feedback = { expected?: string; de?: string; note?: string; table?: { inf: string; tense: Tense; person: number }; alt?: string; override?: boolean }
export type QueueEntry = { it: Item; retry: number; person?: number } // person: ask this bare form of a verb, without a sentence
export type Tile = { w: string; i: number }
export type Task = {
  q: QueueEntry; it: Item; ex: ExKind; intro: boolean; answered: boolean
  ctx?: CtxEntry; example?: CtxEntry; person?: number; opts?: (Item | string)[]; picked?: number
  pool?: Tile[]; chosen?: Tile[]
  result?: number; fb?: Feedback; title?: string; requeued?: QueueEntry | null
  undo?: { item?: CardState; newDay: Store["newDay"]; fresh: number; xp: number; storeXp: number; hist: Store["hist"][string]; combo: number; right: number }
  heard?: string; listening?: boolean; tries?: number
  t0?: number // when the task came on screen
}
export type Session = {
  kind: "daily" | "focus" | "ordered"; title: string; queue: QueueEntry[]; idx: number; right: number; total: number
  fresh: number; xp: number; combo: number; cur?: Task; usedCtx?: Set<string>; secs: number; gift?: number; froze?: boolean; noTts?: boolean; noMic?: boolean; ach: string[]
}
