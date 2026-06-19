'use client'

import * as React from 'react'
import { useAppStore } from '@/lib/store'
import { UploadFlow } from '@/components/exam-prep/upload-flow'
import { DashboardView } from '@/components/exam-prep/dashboard-view'
import { BrowseView } from '@/components/exam-prep/browse-view'
import { PracticeView } from '@/components/exam-prep/practice-view'
import { SearchView } from '@/components/exam-prep/search-view'
import { ExamView } from '@/components/exam-prep/exam-view'
import { FlashcardsView } from '@/components/exam-prep/flashcards-view'
import { GlossaryView } from '@/components/exam-prep/glossary-view'
import { RevisionView } from '@/components/exam-prep/revision-view'
import { AnalyticsView } from '@/components/exam-prep/analytics-view'
import { SessionBuilderView } from '@/components/exam-prep/session-builder-view'
import { SettingsView } from '@/components/exam-prep/settings-view'
import { AppShell } from '@/components/exam-prep/app-shell'
import { Loader2, Sparkles } from 'lucide-react'

export default function Home() {
  const hydrated = useAppStore((s) => s.hydrated)
  const hasData = useAppStore((s) => s.hasData)
  const view = useAppStore((s) => s.view)
  const hydrate = useAppStore((s) => s.hydrate)

  // Hydrate from IndexedDB on first mount
  React.useEffect(() => {
    void hydrate()
  }, [hydrate])

  // Loading state
  if (!hydrated) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
              <Sparkles className="w-8 h-8 text-primary" />
            </div>
            <Loader2 className="w-5 h-5 animate-spin text-primary absolute -bottom-1 -right-1 bg-card rounded-full p-0.5" />
          </div>
          <div className="text-center">
            <p className="font-semibold text-lg">ExamPrep Studio</p>
            <p className="text-sm text-muted-foreground">Loading your study platform...</p>
          </div>
        </div>
      </div>
    )
  }

  // Upload flow (no data yet, or view is explicitly 'upload')
  if (!hasData || view === 'upload') {
    return <UploadFlow />
  }

  // Full-screen views (no app shell chrome)
  if (view === 'practice') {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <main className="flex-1">
          <PracticeView />
        </main>
      </div>
    )
  }

  if (view === 'exam' || view === 'exam-results') {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <main className="flex-1">
          <ExamView />
        </main>
      </div>
    )
  }

  // Standard views with app shell (header + footer nav)
  return (
    <AppShell>
      {view === 'dashboard' && <DashboardView />}
      {view === 'browse' && <BrowseView />}
      {view === 'search' && <SearchView />}
      {view === 'flashcards' && <FlashcardsView />}
      {view === 'glossary' && <GlossaryView />}
      {view === 'revision' && <RevisionView />}
      {view === 'analytics' && <AnalyticsView />}
      {view === 'session-builder' && <SessionBuilderView />}
      {view === 'settings' && <SettingsView />}
    </AppShell>
  )
}
