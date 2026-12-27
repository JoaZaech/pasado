// The conjugator and the SRS/answer-checking core are plain scripts shared with the content validator (tools/build.cjs).
import "../../js/conj.js"
import "../../js/core.js"
import "../../js/recommend.js"
import type { CardState, Tense } from "@/lib/types"

type ConjApi = {
  VERBS: [string, string][]
  TENSES: Record<Tense, { es: string; de: string }>
  PRONOUNS: string[]
  persons(t: Tense): number[]
  conjugate(inf: string, t: Tense, p: number): string
  isIrregular(inf: string, t: Tense): boolean
}
type CoreApi = {
  today(now?: number): number
  grade(st: CardState | undefined, q: number, today: number): CardState
  norm(s: string): string
  stripAcc(s: string): string
  check(input: string, expected: string, strict?: boolean): { q: number; note?: string }
  speechScore(heard: string, target: string): number
}
export type Taste = Record<string, { a: number; b: number }>
type RecApi = {
  learn(taste: Taste, channel: string, watched: number, duration: number, liked: boolean): Taste
  pick(videos: [string, number][], channels: { name: string; kind: string }[], taste: Taste, skip: Set<string>, recent: number[], kind: string): number
}
const g = globalThis as unknown as { Conj: ConjApi; Core: CoreApi; Rec: RecApi }
export const Rec = g.Rec
export const Conj = g.Conj
export const Core = g.Core
