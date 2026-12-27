# Pasado

Spanisch lernen von A2 zu B1, als installierbare Web-App (PWA). Jeden Tag ein paar Minuten: Wortschatz, Verben im Satz, Zeiten, Dialoge, Hören und Sprechen, mit Wiederholung in wachsenden Abständen.

## Was drin ist

- **Kurs mit 24 Lektionen** (1 bis 8 A2, 9 bis 24 B1), aufgebaut wie ein Lehrbuch: Lernziele, Grammatik-Erklärungen, Wortfelder, Übungssätze, ein Dialog mit Verständnisfragen.
- **Verben immer im Satz**: 121 Verben in 11 Zeiten (Presente, estar + gerundio, Indefinido, Imperfecto, Perfecto, Pluscuamperfecto, Futuro, Condicional, Imperativo, Subjuntivo, Futuro perfecto), jede Form mit echten Beispielsätzen.
- **13 Aufgabentypen**: auswählen, Lücke füllen, Satz bauen, übersetzen, Diktat, vorlesen, frei sprechen.
- **Spaced Repetition** (SM-2-artig), Tagesziel, XP, Level, Serie, Erfolge, Statistik.
- Verb-Trainer, Wörterbuch, Paare-Spiel, Grammatik-Übersicht, Sicherung als Datei.
- Läuft offline; der Fortschritt liegt nur im Browser des Geräts.

## Auf dem Weg zur B1-Prüfung

- **Kernpfad**: Der Kurs führt durch rund 65 Karten pro Lektion (30 Wörter, 10 bis 14 Verbformen, 20 Sätze, bis zu 6 Entscheidungsübungen). Die übrigen Wörter und Sätze einer Lektion sind freiwillig und über die Gruppen der Lektion erreichbar; im Kurs kommen sie erst nach Lektion 24.
- **Überspringen**: „Kenne ich schon" bei jeder neuen Karte, „Das kann ich schon" für eine ganze Lektion. Übersprungene Karten kommen in den nächsten Wochen zur Kontrolle wieder.
- **Grammatik in der Tageslektion**: Vor neuen Karten einer Lektion kommt ihre nächste ungelesene Erklärung.
- **Prüfungstraining** (in jeder Lektion ab 5): ein Lesetext mit Fragen, eine Schreibaufgabe mit Muster und Selbstkontrolle, ein Monolog mit Uhr und Musterantwort, im Format des DELE B1 (`content/exam/`).
- **vos**: Formen wie *tenés* oder *hablás* werden erkannt und nicht als Fehler gewertet; abgefragt wird tú.
- **Fortschritt**: „kennengelernt" und „sitzt" (nächste Wiederholung frühestens in einer Woche) für den ganzen Kurs.

## Videos und Podcasts

- **Videos auf Spanisch** (Üben → Videos): ein Hochkant-Feed ohne Ende aus den Kurzvideos der Kanäle in `content/video-channels.json`. Es kommen nur Videos hinein, deren Titel spanisch ist und kein Englisch enthält (`tools/videos.cjs`).
- **Auswahl im Feed** (`js/recommend.js`, Test in `tools/test-recommend.cjs`): Die App merkt sich pro Kanal, welchen Anteil eines Videos du schaust, was du wegwischst und wo du das Herz setzt. Kanäle, die du magst, kommen öfter, unbekannte bekommen weiter ihre Chance, derselbe Kanal kommt selten mehrmals hintereinander. Das alles bleibt im Browser.
- **Podcasts** (Üben → Podcasts): Folgen aus `content/podcasts.json`, nur verlinkt, zum Abhaken.
- **Hörzeit**: Die gesehene Videozeit und die Länge abgehakter Folgen stehen unter Fortschritt.
- **Täglich neu**: Der Workflow läuft jede Nacht, holt neue Videos und Folgen und veröffentlicht neu. GitHub schaltet solche Zeitpläne nach 60 Tagen ohne Änderung am Repository ab; dann unter Actions wieder einschalten.

## Technik

React 19, Vite, Tailwind CSS 4, shadcn/ui (Base UI). Kein Server, keine Konten.

| Pfad | Inhalt |
|---|---|
| `content/*.json` | Lerninhalte (Wortfelder, Sätze, Verb-Kontexte, Lektionen) |
| `tools/build.cjs` | prüft die Inhalte und schreibt `src/data/data.js`; jede Verbform wird gegen den Konjugator gerechnet |
| `js/conj.js`, `js/core.js` | Konjugator und Lernlogik (Abstände, Antwortprüfung), von App und Prüfwerkzeug gemeinsam genutzt |
| `src/lib/engine.ts` | Speicher, Katalog, Lernrunden, Navigation, Sprache |
| `src/views/` | Ansichten, gebaut aus `src/components/ui` (shadcn) |

```bash
npm install
npm run dev      # Entwicklungsserver
npm test         # Konjugator und Lernlogik
npm run build    # Inhalte prüfen, Typen prüfen, nach dist/ bauen
```

## Veröffentlichen

`.github/workflows/deploy.yml` baut bei jedem Push auf `main` und veröffentlicht `dist/` auf GitHub Pages (im Repository unter Settings → Pages als Quelle „GitHub Actions“ wählen).

## Auf Android installieren

Seite in Chrome öffnen → Menü ⋮ → „App installieren“ (oder „Zum Startbildschirm hinzufügen“). Sprech-Aufgaben brauchen Internet und die Mikrofon-Erlaubnis.

## Zugangsschutz

Beim ersten Öffnen fragt die App nach einem vierstelligen Code und merkt ihn sich auf dem Gerät.
Das ist ein Höflichkeitsschloss: Die Prüfung läuft im Browser und die Dateien liegen öffentlich,
wer in den Code schaut, kommt daran vorbei. Echten Schutz gibt es nur, wenn ein Server den Code
prüft, bevor er die Dateien ausliefert (zum Beispiel ein Cloudflare Worker vor einem privaten Repo).

Die App hat keinen Server, keine Konten und sendet keine Daten. Der Lernfortschritt liegt nur im
Browser des Geräts.
