import type { ComponentType } from "react"

import { E, useEngine, type View } from "@/lib/engine"
import { DialogView, HomeView, UnitView } from "@/views/Course"
import { ExamView } from "@/views/Exam"
import { GrammarPageView, GrammarView, HelpView, MoreView, SettingsView } from "@/views/More"
import { DictView, GroupView, MatchView, PracticeView, VerbView, VerbsView } from "@/views/Practice"
import { PodcastsView, VideosView } from "@/views/Videos"
import { SessionView, SummaryView } from "@/views/Session"
import { StatsView } from "@/views/Stats"

const VIEWS: Record<View, ComponentType> = {
  home: HomeView, practice: PracticeView, stats: StatsView, more: MoreView, unit: UnitView, dialog: DialogView, session: SessionView, summary: SummaryView,
  match: MatchView, verbs: VerbsView, verb: VerbView, dict: DictView, grammar: GrammarView, page: GrammarPageView, settings: SettingsView, help: HelpView, group: GroupView, exam: ExamView, videos: VideosView, podcasts: PodcastsView,
}

export function App() {
  useEngine()
  const Current = VIEWS[E.view]
  return <Current />
}

export default App
