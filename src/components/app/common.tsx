import type { ComponentType, ReactNode } from "react"
import { ArrowLeftIcon, ChartNoAxesColumnIcon, CheckIcon, ChevronRightIcon, GraduationCapIcon, MenuIcon, TargetIcon, Volume2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table"
import { E, PRONOUNS, back, canSpeak, conjugate, gapRe, go, personsFor, speak, type View } from "@/lib/engine"
import type { Tense } from "@/lib/types"
import { cn } from "@/lib/utils"

type Icon = ComponentType<{ className?: string }>

export function Page({ children, tabs, className }: { children: ReactNode; tabs?: boolean; className?: string }) {
  return <main className={cn("mx-auto flex w-full max-w-md flex-col gap-4 px-4 pt-4", tabs ? "pb-24" : "pb-10", className)}>{children}</main>
}

export function TopBar({ title, right, onBack }: { title: string; right?: ReactNode; onBack?: () => void }) {
  return (
    <header className="sticky top-0 z-10 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex min-h-14 w-full max-w-md items-center gap-2 px-2 py-1.5">
        <Button variant="ghost" size="icon-lg" className="size-11" aria-label="Zurück" data-a="back" onClick={onBack ?? back}>
          <ArrowLeftIcon />
        </Button>
        <h1 className="min-w-0 flex-1 font-heading text-base leading-tight font-semibold text-balance">{title}</h1>
        {right}
      </div>
    </header>
  )
}

export function TabTitle({ children }: { children: ReactNode }) {
  return <h1 className="font-heading text-2xl font-semibold tracking-tight">{children}</h1>
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mt-2 font-heading text-sm font-semibold text-muted-foreground">{children}</h2>
}

const TAB_ITEMS: [View, Icon, string][] = [
  ["home", GraduationCapIcon, "Kurs"],
  ["practice", TargetIcon, "Üben"],
  ["stats", ChartNoAxesColumnIcon, "Fortschritt"],
  ["more", MenuIcon, "Mehr"],
]
export function TabBar() {
  return (
    <nav aria-label="Hauptnavigation" className="fixed inset-x-0 bottom-0 z-10 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="mx-auto grid w-full max-w-md grid-cols-4">
        {TAB_ITEMS.map(([v, TabIcon, label]) => (
          <button
            key={v}
            type="button"
            data-a="tab"
            data-v={v}
            aria-current={E.tab === v ? "page" : undefined}
            onClick={() => go(v)}
            className="flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:text-primary"
          >
            <TabIcon className="size-5" />
            {label}
          </button>
        ))}
      </div>
    </nav>
  )
}

export function SpeakButton({ text, slow, size = "icon-sm", className }: { text: string; slow?: boolean; size?: "icon-sm" | "icon-lg"; className?: string }) {
  if (!canSpeak()) return null
  return (
    <Button
      variant="ghost"
      size={size}
      className={cn("relative shrink-0 align-middle after:absolute after:-inset-2", className)}
      aria-label={slow ? "Langsam vorlesen" : "Vorlesen"}
      onClick={e => { e.stopPropagation(); speak(text, slow) }}
    >
      <Volume2Icon />
    </Button>
  )
}

// Circular progress with a label in the middle.
export function Ring({ pct, children, className }: { pct: number; children: ReactNode; className?: string }) {
  const p = Math.round(Math.max(0, Math.min(1, pct)) * 100)
  return (
    <span className={cn("relative inline-flex size-12 shrink-0 items-center justify-center text-sm font-semibold", className)}>
      <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" className="stroke-muted" />
        <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" strokeLinecap="round" pathLength="100" strokeDasharray={`${p} 100`} className="stroke-primary" />
      </svg>
      <span className="relative">{children}</span>
    </span>
  )
}

// A full-width row that opens something.
export function NavRow({ icon: RowIcon, title, sub, done, onClick, ...rest }: {
  icon?: Icon; title: string; sub?: string; done?: boolean; onClick: () => void; [data: `data-${string}`]: string | number | undefined
}) {
  return (
    <Item variant="outline" render={<button type="button" onClick={onClick} {...rest} />} className="min-h-14 text-left hover:bg-muted">
      {RowIcon && (
        <ItemMedia variant="icon">
          <RowIcon />
        </ItemMedia>
      )}
      <ItemContent>
        <ItemTitle>{title}</ItemTitle>
        {sub && <ItemDescription>{sub}</ItemDescription>}
      </ItemContent>
      <ItemActions>{done ? <><CheckIcon className="size-4 text-success" /><span className="sr-only">erledigt</span></> : <ChevronRightIcon className="size-4 text-muted-foreground" />}</ItemActions>
    </Item>
  )
}

export function ConjTable({ inf, tense, mark, all }: { inf: string; tense: Tense; mark?: number; all?: boolean }) {
  return (
    <Table>
      <TableBody>
        {personsFor(tense, all).map(p => (
          <TableRow key={p} aria-current={p === mark ? "true" : undefined} className={cn(p === mark && "bg-primary/10 font-semibold")}>
            <TableCell className="w-2/5 text-muted-foreground" lang="es">{PRONOUNS[p]}</TableCell>
            <TableCell className="font-medium" lang="es">{conjugate(inf, tense, p)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

// A sentence with one word blanked out.
export function GapSentence({ text, form, filled }: { text: string; form?: string; filled?: string }) {
  const m = form ? gapRe(form).exec(text) : null
  const gap = filled
    ? <span className="font-semibold text-primary">{filled}</span>
    : <span data-gap="" className="mx-1 inline-block w-16 translate-y-0.5 border-b-2 border-primary"><span className="sr-only" lang="de">Lücke</span></span>
  if (!m) {
    const [a, b] = text.split("___")
    return b === undefined ? <>{text}</> : <>{a}{gap}{b}</>
  }
  return <>{text.slice(0, m.index)}{gap}{text.slice(m.index + m[0].length)}</>
}
