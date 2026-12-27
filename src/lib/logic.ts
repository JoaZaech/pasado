// The conjugator and the SRS/answer-checking core are plain scripts shared with the content validator (tools/build.cjs).
import "../../js/conj.js"
import "../../js/core.js"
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
const g = globalThis as unknown as { Conj: ConjApi; Core: CoreApi }
export const Conj = g.Conj
export const Core = g.Core
