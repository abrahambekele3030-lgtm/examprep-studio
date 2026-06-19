'use client'

import * as React from 'react'
import { useTheme } from 'next-themes'
import { toast } from 'sonner'
import { useAppStore } from '@/lib/store'
import * as idb from '@/lib/idb-store'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import {
  Settings as SettingsIcon,
  Sun,
  Moon,
  Monitor,
  Palette,
  Keyboard,
  BookOpen,
  Download,
  Upload,
  Database,
  Trash2,
  RefreshCw,
  Info,
  Heart,
  ArrowLeft,
  FileJson,
} from 'lucide-react'

// ===== Constants =====

const APP_VERSION = '1.0.0'
const BUILD_DATE = new Date().toLocaleDateString(undefined, {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
})

interface ShortcutEntry {
  keys: string[]
  action: string
}

const PRACTICE_SHORTCUTS: ShortcutEntry[] = [
  { keys: ['1', '2', '3', '4'], action: 'Select option' },
  { keys: ['Enter'], action: 'Submit / Next' },
  { keys: ['H'], action: 'Toggle hint' },
  { keys: ['E'], action: 'Cycle explanation tier' },
  { keys: ['←'], action: 'Previous question' },
  { keys: ['→'], action: 'Next question' },
  { keys: ['B'], action: 'Toggle bookmark' },
  { keys: ['Esc'], action: 'Exit practice' },
  { keys: ['?'], action: 'Open shortcuts help' },
]

const EXAM_SHORTCUTS: ShortcutEntry[] = [
  { keys: ['1', '2', '3', '4'], action: 'Select option' },
  { keys: ['←'], action: 'Previous question' },
  { keys: ['→'], action: 'Next question' },
]

// ===== Helpers =====

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-md border border-border bg-muted px-2 font-mono text-xs font-semibold shadow-[0_2px_0_0_var(--border)]">
      {children}
    </kbd>
  )
}

function downloadJson(payload: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function todayStamp(): string {
  return new Date().toISOString().slice(0, 10)
}

// ===== Component =====

interface ProgressPayload {
  version: 1
  exportedAt: number
  data: {
    attempts?: unknown[]
    bookmarks?: unknown[]
    notes?: unknown[]
    flashcardProgress?: unknown[]
    examSessions?: unknown[]
    srs?: unknown[]
    settings?: unknown
  }
}

export function SettingsView() {
  const settings = useAppStore((s) => s.settings)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const clearData = useAppStore((s) => s.clearData)
  const setView = useAppStore((s) => s.setView)
  const attempts = useAppStore((s) => s.attempts)
  const { theme, setTheme } = useTheme()

  // ===== Theme handling =====
  const setThemeMode = (mode: 'light' | 'dark' | 'system') => {
    setTheme(mode)
    void updateSettings({ theme: mode })
  }

  // Sync next-themes with persisted settings.theme on mount.
  // Intentionally runs once on mount so the user's saved theme wins.
  React.useEffect(() => {
    if (settings.theme && settings.theme !== theme) {
      setTheme(settings.theme)
    }
  }, [])

  // ===== Import flow =====
  const importInputRef = React.useRef<HTMLInputElement>(null)
  const [importDialogOpen, setImportDialogOpen] = React.useState(false)
  const [pendingImport, setPendingImport] =
    React.useState<ProgressPayload | null>(null)

  const doImport = async (parsed: ProgressPayload) => {
    try {
      const d = parsed.data
      if (Array.isArray(d.attempts)) {
        for (const a of d.attempts) {
          await idb.addAttempt(a as Parameters<typeof idb.addAttempt>[0])
        }
      }
      if (Array.isArray(d.bookmarks)) {
        for (const b of d.bookmarks) {
          await idb.addBookmark(b as Parameters<typeof idb.addBookmark>[0])
        }
      }
      if (Array.isArray(d.notes)) {
        for (const n of d.notes) {
          await idb.setNote(n as Parameters<typeof idb.setNote>[0])
        }
      }
      if (Array.isArray(d.flashcardProgress)) {
        for (const f of d.flashcardProgress) {
          await idb.setFlashcardProgress(
            f as Parameters<typeof idb.setFlashcardProgress>[0]
          )
        }
      }
      if (Array.isArray(d.examSessions)) {
        for (const s of d.examSessions) {
          await idb.saveExamSession(
            s as Parameters<typeof idb.saveExamSession>[0]
          )
        }
      }
      if (Array.isArray(d.srs)) {
        for (const s of d.srs) {
          await idb.putSrs(s as Parameters<typeof idb.putSrs>[0])
        }
      }
      if (d.settings) {
        await idb.saveSettings(
          d.settings as Parameters<typeof idb.saveSettings>[0]
        )
      }
      toast.success('Progress imported. Reloading…')
      window.setTimeout(() => window.location.reload(), 800)
    } catch (err) {
      console.error('Import failed', err)
      toast.error('Failed to import. Check the file format.')
    }
  }

  const handleImportFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0]
    // Reset input so the same file can be re-picked
    e.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as ProgressPayload
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        parsed.version !== 1 ||
        !parsed.data
      ) {
        toast.error('Invalid file: missing version or data.')
        return
      }
      if (attempts.length > 0) {
        setPendingImport(parsed)
        setImportDialogOpen(true)
      } else {
        await doImport(parsed)
      }
    } catch (err) {
      console.error(err)
      toast.error('Failed to read file. Make sure it is a valid JSON export.')
    }
  }

  // ===== Export progress =====
  const exportProgress = async () => {
    try {
      const [
        allAttempts,
        allBookmarks,
        allNotes,
        allFlashcards,
        allExamSessions,
        allSrs,
        currentSettings,
      ] = await Promise.all([
        idb.getAllAttempts(),
        idb.getAllBookmarks(),
        idb.getAllNotes(),
        idb.getAllFlashcardProgress(),
        idb.getAllExamSessions(),
        idb.getAllSrs(),
        idb.getSettings(),
      ])
      const payload: ProgressPayload = {
        version: 1,
        exportedAt: Date.now(),
        data: {
          attempts: allAttempts,
          bookmarks: allBookmarks,
          notes: allNotes,
          flashcardProgress: allFlashcards,
          examSessions: allExamSessions,
          srs: allSrs,
          settings: currentSettings,
        },
      }
      downloadJson(payload, `examprep-progress-${todayStamp()}.json`)
      toast.success('Progress exported')
    } catch (err) {
      console.error(err)
      toast.error('Failed to export progress')
    }
  }

  // ===== Export question bank =====
  const exportQuestionBank = async () => {
    try {
      const [questions, report] = await Promise.all([
        idb.getAllQuestions(),
        idb.getRepairReport(),
      ])
      const payload = {
        version: 1,
        exportedAt: Date.now(),
        data: {
          questions,
          repairReport: report || null,
        },
      }
      downloadJson(payload, `examprep-questions-${todayStamp()}.json`)
      toast.success(`Exported ${questions.length} questions`)
    } catch (err) {
      console.error(err)
      toast.error('Failed to export question bank')
    }
  }

  const activeTheme = (theme || settings.theme || 'system') as
    | 'light'
    | 'dark'
    | 'system'

  return (
    <div className="min-h-screen bg-background animate-fade-in">
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 lg:py-8">
        {/* Header */}
        <header className="mb-6">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setView('dashboard')}
            className="mb-3 h-11 -ml-2 text-muted-foreground"
          >
            <ArrowLeft className="size-4" />
            Back
          </Button>
          <div className="flex items-start gap-3">
            <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <SettingsIcon className="size-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Settings
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Customize your study experience, manage your data, and export
                your progress.
              </p>
            </div>
          </div>
        </header>

        <div className="space-y-6">
          {/* ===== Appearance ===== */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette className="size-5 text-primary" aria-hidden />
                Appearance
              </CardTitle>
              <CardDescription>
                How ExamPrep looks on your device.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Theme */}
              <div className="space-y-2">
                <Label>Theme</Label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { mode: 'light', label: 'Light', icon: Sun },
                      { mode: 'dark', label: 'Dark', icon: Moon },
                      {
                        mode: 'system',
                        label: 'System',
                        icon: Monitor,
                      },
                    ] as const
                  ).map((t) => {
                    const active = activeTheme === t.mode
                    const Icon = t.icon
                    return (
                      <button
                        key={t.mode}
                        type="button"
                        onClick={() => setThemeMode(t.mode)}
                        aria-pressed={active}
                        className={`flex h-14 flex-col items-center justify-center gap-1 rounded-lg border-2 text-sm font-medium transition-all ${
                          active
                            ? 'border-primary bg-primary/5 text-primary'
                            : 'border-border text-muted-foreground hover:bg-muted/50'
                        }`}
                      >
                        <Icon className="size-5" aria-hidden />
                        {t.label}
                      </button>
                    )
                  })}
                </div>
                <p className="text-xs text-muted-foreground">
                  System follows your operating system preference.
                </p>
              </div>
              <Separator />
              {/* Default explanation tier */}
              <div className="space-y-2">
                <Label htmlFor="tier-select">Default explanation tier</Label>
                <Select
                  value={settings.defaultExplanationTier}
                  onValueChange={(v) =>
                    updateSettings({
                      defaultExplanationTier: v as
                        | 'beginner'
                        | 'intermediate'
                        | 'advanced',
                    })
                  }
                >
                  <SelectTrigger id="tier-select" className="h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="beginner">Beginner</SelectItem>
                    <SelectItem value="intermediate">Intermediate</SelectItem>
                    <SelectItem value="advanced">Advanced</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  The default explanation depth shown when you submit an answer.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* ===== Practice & Exam ===== */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="size-5 text-secondary" aria-hidden />
                Practice &amp; Exam
              </CardTitle>
              <CardDescription>
                Defaults for practice and exam sessions.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <Label
                  htmlFor="shortcuts-switch"
                  className="cursor-pointer items-start"
                >
                  <div>
                    <span className="flex items-center gap-2">
                      <Keyboard
                        className="size-4 text-muted-foreground"
                        aria-hidden
                      />
                      Keyboard shortcuts enabled
                    </span>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Use the keyboard to navigate practice and exam screens.
                    </p>
                  </div>
                </Label>
                <Switch
                  id="shortcuts-switch"
                  checked={settings.keyboardShortcutsEnabled}
                  onCheckedChange={(v) =>
                    updateSettings({ keyboardShortcutsEnabled: v })
                  }
                />
              </div>
              <Separator />
              <div className="space-y-2">
                <Label htmlFor="exam-time-select">
                  Default exam time (minutes)
                </Label>
                <Select
                  value={String(settings.defaultExamTimeMin)}
                  onValueChange={(v) =>
                    updateSettings({ defaultExamTimeMin: Number(v) })
                  }
                >
                  <SelectTrigger id="exam-time-select" className="h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[15, 30, 45, 60, 90].map((m) => (
                      <SelectItem key={m} value={String(m)}>
                        {m} minutes
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Used as the default time limit when starting a new exam.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* ===== Keyboard Shortcuts Reference ===== */}
          {settings.keyboardShortcutsEnabled && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Keyboard
                    className="size-5 text-secondary"
                    aria-hidden
                  />
                  Keyboard Shortcuts
                </CardTitle>
                <CardDescription>
                  Quick reference for the keys you can press during sessions.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div>
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Practice mode
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {PRACTICE_SHORTCUTS.map((s, i) => (
                      <div
                        key={`p-${i}`}
                        className="flex items-center justify-between gap-2 rounded-md border border-border p-2.5"
                      >
                        <span className="text-sm">{s.action}</span>
                        <div className="flex gap-1">
                          {s.keys.map((k, j) => (
                            <Kbd key={j}>{k}</Kbd>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <Separator />
                <div>
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Exam mode
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {EXAM_SHORTCUTS.map((s, i) => (
                      <div
                        key={`e-${i}`}
                        className="flex items-center justify-between gap-2 rounded-md border border-border p-2.5"
                      >
                        <span className="text-sm">{s.action}</span>
                        <div className="flex gap-1">
                          {s.keys.map((k, j) => (
                            <Kbd key={j}>{k}</Kbd>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* ===== Data Management ===== */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="size-5 text-primary" aria-hidden />
                Data Management
              </CardTitle>
              <CardDescription>
                Export, import, or reset your study data. All data lives in
                your browser.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Export Progress */}
              <div className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-medium">Export progress</div>
                  <div className="text-xs text-muted-foreground">
                    Attempts, bookmarks, notes, SRS, exam sessions, and settings
                    as JSON.
                  </div>
                </div>
                <Button
                  variant="outline"
                  className="h-11"
                  onClick={exportProgress}
                >
                  <Download className="size-4" aria-hidden />
                  Export
                </Button>
              </div>

              {/* Import Progress */}
              <div className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-medium">Import progress</div>
                  <div className="text-xs text-muted-foreground">
                    Restore progress from a previously exported JSON file.
                  </div>
                </div>
                <Button
                  variant="outline"
                  className="h-11"
                  onClick={() => importInputRef.current?.click()}
                >
                  <Upload className="size-4" aria-hidden />
                  Import
                </Button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={handleImportFile}
                />
              </div>

              <Separator />

              {/* Export Question Bank */}
              <div className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-medium">
                    Export question bank
                  </div>
                  <div className="text-xs text-muted-foreground">
                    All questions plus the repair report as JSON.
                  </div>
                </div>
                <Button
                  variant="outline"
                  className="h-11"
                  onClick={exportQuestionBank}
                >
                  <FileJson className="size-4" aria-hidden />
                  Export
                </Button>
              </div>

              <Separator />

              {/* Re-upload Dataset (amber — destructive) */}
              <div className="flex flex-col gap-2 rounded-lg border border-amber-300 bg-amber-500/5 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-medium">Re-upload dataset</div>
                  <div className="text-xs text-muted-foreground">
                    Replace ALL current data and reset progress to upload a new
                    dataset.
                  </div>
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="outline"
                      className="h-11 border-amber-400 text-amber-700 hover:bg-amber-500/10 dark:text-amber-300"
                    >
                      <RefreshCw className="size-4" aria-hidden />
                      Re-upload
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        Re-upload dataset?
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        This will replace ALL current data and reset progress.
                        Continue?
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel className="h-11">
                        Cancel
                      </AlertDialogCancel>
                      <AlertDialogAction
                        className="h-11 bg-amber-600 text-white hover:bg-amber-700"
                        onClick={async () => {
                          await clearData()
                          setView('upload')
                          toast.success('Ready for new upload')
                        }}
                      >
                        Continue
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>

              {/* Clear All Data (destructive) */}
              <div className="flex flex-col gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-medium">Clear all data</div>
                  <div className="text-xs text-muted-foreground">
                    Permanently delete questions, attempts, bookmarks, notes,
                    and progress.
                  </div>
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" className="h-11">
                      <Trash2 className="size-4" aria-hidden />
                      Clear all
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Clear all data?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will permanently delete all questions, attempts,
                        bookmarks, notes, and progress. This cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel className="h-11">
                        Cancel
                      </AlertDialogCancel>
                      <AlertDialogAction
                        className="h-11"
                        onClick={async () => {
                          await clearData()
                          toast.success('All data cleared')
                        }}
                      >
                        Delete everything
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </CardContent>
          </Card>

          {/* ===== About ===== */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Info className="size-5 text-secondary" aria-hidden />
                About
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Version:</span>
                  <Badge variant="secondary">v{APP_VERSION}</Badge>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Built:</span>
                  <span className="font-medium">{BUILD_DATE}</span>
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                ExamPrep is a focused, client-side study companion for
                university entrance exams. Browse by subject and unit, practice
                with tiered explanations, run timed exams, drill flashcards,
                and track your progress — all stored privately in your browser.
              </p>
              <div className="flex items-center gap-1.5 text-sm font-medium text-primary">
                Made with
                <Heart className="size-4 fill-primary" aria-hidden />
                for students preparing for university entrance exams
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ===== Import confirm dialog ===== */}
        <AlertDialog
          open={importDialogOpen}
          onOpenChange={(open) => {
            setImportDialogOpen(open)
            if (!open) setPendingImport(null)
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Overwrite existing data?</AlertDialogTitle>
              <AlertDialogDescription>
                You already have {attempts.length} recorded{' '}
                {attempts.length === 1 ? 'attempt' : 'attempts'}. Importing will
                merge this file into your current data. Continue?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="h-11">Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="h-11"
                onClick={async () => {
                  if (pendingImport) await doImport(pendingImport)
                  setPendingImport(null)
                  setImportDialogOpen(false)
                }}
              >
                Import
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  )
}
