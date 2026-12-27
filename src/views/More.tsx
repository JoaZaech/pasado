import { useRef, useState, type ReactNode } from "react"
import { BookOpenIcon, CircleHelpIcon, DownloadIcon, LightbulbIcon, SearchIcon, SettingsIcon, Trash2Icon, UploadIcon } from "lucide-react"
import { toast } from "sonner"

import { NavRow, Page, SectionTitle, TabBar, TabTitle, TopBar } from "@/components/app/common"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel, FieldSeparator, FieldTitle } from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { GRAMMAR } from "@/data/grammar"
import { E, ITEMS, UNITS, actions, go, group, hasSR, hasTTS, learned, unitOf } from "@/lib/engine"
import type { Settings } from "@/lib/types"

export function MoreView() {
  return (
    <>
      <Page tabs>
        <TabTitle>Mehr</TabTitle>
        <NavRow icon={LightbulbIcon} title="Grammatik" sub="Alle Zeiten und Regeln kurz erklärt" onClick={() => go("grammar")} />
        <NavRow icon={BookOpenIcon} title="Verb-Trainer" sub="Alle Formen eines Verbs und Übungen im Satz" onClick={() => go("verbs")} />
        <NavRow icon={SearchIcon} title="Wörterbuch" sub="Im gesamten Wortschatz suchen" onClick={() => go("dict")} />
        <NavRow icon={SettingsIcon} title="Einstellungen" sub="Tagesziel, Ton, Sprache, Sicherung" data-a="settings" onClick={() => go("settings")} />
        <NavRow icon={CircleHelpIcon} title="So funktioniert Pasado" sub="Lernmethode und Tipps" onClick={() => go("help")} />
      </Page>
      <TabBar />
    </>
  )
}

const HELP: [string, string][] = [
  ["Jeden Tag ein bisschen.", "„Heute lernen“ mischt fällige Wiederholungen mit neuen Karten aus deiner aktuellen Lektion. Mehr brauchst du nicht zu tun."],
  ["Wiederholung mit Abstand.", "Was du richtig beantwortest, kommt nach 1 Tag, dann nach 3 Tagen, dann in immer größeren Abständen wieder. Fehler kommen am nächsten Tag zurück. So bleibt es im Langzeitgedächtnis, ohne dass du viel Zeit brauchst."],
  ["Immer im Satz.", "Verben konjugierst du in echten Sätzen, Wörter lernst du mit Beispielsatz. Die Aufgaben werden schwerer, je sicherer eine Karte sitzt: erst auswählen, dann einsetzen, dann frei schreiben und sprechen."],
  ["Der Kurs.", `${UNITS.length} Lektionen führen von A2 zu B1. Du kannst jederzeit in eine Lektion springen; neue Karten kommen in Kursreihenfolge.`],
  ["„Ich lag richtig“.", "Bei freien Übersetzungen gibt es oft mehrere richtige Lösungen. Dann zählt dein Urteil."],
  ["Installieren.", "In Chrome auf Android: Menü ⋮ → „App installieren“ oder „Zum Startbildschirm hinzufügen“. Danach läuft die App auch offline (Sprech-Aufgaben brauchen Internet)."],
  ["Sicherung.", "Der Fortschritt liegt nur auf diesem Gerät. Unter Einstellungen kannst du ihn als Datei sichern und wieder einspielen."],
]
export function HelpView() {
  return (
    <>
      <TopBar title="So funktioniert Pasado" />
      <Page>
        {HELP.map(([head, text]) => <p key={head} className="leading-relaxed"><b>{head}</b> {text}</p>)}
      </Page>
    </>
  )
}

export function GrammarView() {
  return (
    <>
      <TopBar title="Grammatik" />
      <Page>
        <SectionTitle>Überblick</SectionTitle>
        {GRAMMAR.map((g, i) => <NavRow key={i} title={g.title} sub={g.sub} onClick={() => go("page", { i })} />)}
        {UNITS.length > 0 && <SectionTitle>Aus den Lektionen</SectionTitle>}
        {UNITS.flatMap(u => u.grammar.map((g, i) => (
          <NavRow key={`${u.n}:${i}`} title={g.title} sub={`Lektion ${u.n} · ${u.title}`} done={!!E.store.done[`g:${u.n}:${i}`]} onClick={() => actions.unitGrammar(u.n, i)} />
        )))}
      </Page>
    </>
  )
}

export function GrammarPageView() {
  const p = E.param as { u?: number; i: number; then?: string }
  const g = p.u ? unitOf(p.u)!.grammar[p.i] : GRAMMAR[p.i]
  const gid = (g as { group?: string }).group
  const grp = gid ? group(gid) : undefined
  return (
    <>
      <TopBar title={g.title} />
      <Page>
        {p.then && <Badge variant="secondary">Kurz erklärt, bevor es losgeht</Badge>}
        {/* Grammar html is ours: the content build only lets a short list of bare tags through. */}
        <div className="prose-note" dangerouslySetInnerHTML={{ __html: g.html }} />
        {p.then ? <Button className="h-12 w-full text-base" data-a="thenDaily" onClick={() => actions.daily(p.then === "extra")}>Verstanden · weiter zur Lektion</Button>
          : grp && <Button className="h-12 w-full text-base" onClick={() => actions.focus(grp.id)}>Jetzt üben</Button>}
      </Page>
    </>
  )
}

function Toggle({ k, title, children, disabled }: { k: "tts" | "mic" | "sfx" | "vos"; title: string; children: ReactNode; disabled?: boolean }) {
  return (
    <Field orientation="horizontal" data-disabled={disabled || undefined}>
      <FieldContent>
        <FieldLabel htmlFor={`set-${k}`}>{title}</FieldLabel>
        <FieldDescription>{children}</FieldDescription>
      </FieldContent>
      <Switch id={`set-${k}`} checked={E.store.settings[k]} disabled={disabled} onCheckedChange={v => actions.setSetting(k, v)} />
    </Field>
  )
}

export function SettingsView() {
  const s = E.store.settings
  const file = useRef<HTMLInputElement>(null)
  const [backup, setBackup] = useState<{ items: Record<string, unknown> } | null>(null)
  const [askReset, setAskReset] = useState(false)
  return (
    <>
      <TopBar title="Einstellungen" />
      <Page>
        <FieldGroup>
          <Field>
            <FieldTitle>Tagesziel</FieldTitle>
            <FieldDescription>Bestimmt Tagesziel, Aufgaben und neue Karten.</FieldDescription>
            <ToggleGroup variant="outline" spacing={0} className="w-full" aria-label="Tagesziel in Minuten" value={[String(s.min)]}
              onValueChange={v => { if (v[0]) actions.setSetting("min", Number(v[0]) as Settings["min"]) }}>
              {[5, 10, 15].map(m => <ToggleGroupItem key={m} value={String(m)} className="h-11 flex-1 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary aria-pressed:hover:text-primary-foreground">{m} min</ToggleGroupItem>)}
            </ToggleGroup>
          </Field>
          <FieldSeparator />
          <Toggle k="tts" title="Vorlesen" disabled={!hasTTS}>
            {hasTTS ? "Spanische Wörter und Sätze anhören, Hör-Aufgaben." : "Dieser Browser unterstützt keine Sprachausgabe."}
          </Toggle>
          <Toggle k="mic" title="Sprech-Aufgaben" disabled={!hasSR}>
            {hasSR ? "Du sprichst, die App prüft. Die Erkennung läuft über den Sprachdienst deines Browsers (bei Chrome: Google) und braucht Internet und Mikrofon." : "Dieser Browser unterstützt keine Spracherkennung (Chrome auf Android kann es)."}
          </Toggle>
          <Toggle k="sfx" title="Töne">Kurze Töne bei richtig, falsch und am Ende einer Runde.</Toggle>
          <Toggle k="vos" title="vosotros in Tabellen zeigen">Die Spanien-Form (habláis, comisteis) in den Verbtabellen zeigen. Abgefragt wird ustedes.</Toggle>
        </FieldGroup>

        <SectionTitle>Fortschritt sichern</SectionTitle>
        <p className="text-sm text-muted-foreground">Der Fortschritt liegt nur auf diesem Gerät. Sichere ihn ab und zu als Datei.</p>
        <Button variant="outline" className="h-11" onClick={actions.exportBackup}><DownloadIcon data-icon="inline-start" />Sicherung herunterladen</Button>
        <Button variant="outline" className="h-11" onClick={() => file.current?.click()}><UploadIcon data-icon="inline-start" />Sicherung einspielen</Button>
        <input
          ref={file} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-label="Sicherungsdatei wählen"
          onChange={async e => {
            const f = e.target.files?.[0]
            e.target.value = ""
            if (!f) return
            const b = await actions.readBackup(f)
            if (b) setBackup(b); else toast.error("Diese Datei ist keine gültige Pasado-Sicherung.")
          }}
        />
        <AlertDialog open={!!backup} onOpenChange={o => { if (!o) setBackup(null) }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Sicherung einspielen?</AlertDialogTitle>
              <AlertDialogDescription>Die Sicherung enthält {backup ? Object.keys(backup.items).length : 0} Karten. Der aktuelle Fortschritt wird ersetzt.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Abbrechen</AlertDialogCancel>
              <AlertDialogAction onClick={() => { const ok = actions.restore(backup); setBackup(null); if (ok) toast.success("Sicherung eingespielt.") }}>Einspielen</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={askReset} onOpenChange={setAskReset}>
          <AlertDialogTrigger render={<Button variant="destructive" className="h-11" data-a="reset"><Trash2Icon data-icon="inline-start" />Fortschritt löschen</Button>} />
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Fortschritt löschen?</AlertDialogTitle>
              <AlertDialogDescription>Der gesamte Lernfortschritt wird gelöscht. Das kann nicht rückgängig gemacht werden. Deine Einstellungen bleiben.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Abbrechen</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => { actions.reset(); setAskReset(false); toast.success("Fortschritt gelöscht.") }}>Löschen</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <p className="text-sm text-muted-foreground">{ITEMS.size} Lernkarten · {learned([...ITEMS.keys()])} gelernt</p>
      </Page>
    </>
  )
}
