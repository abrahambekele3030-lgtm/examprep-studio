'use client'

import * as React from 'react'
import {
  Clock,
  Flag,
  FlagOff,
  ChevronLeft,
  ChevronRight,
  Grid3x3,
  CheckCircle2,
  XCircle,
  CircleDashed,
  Trophy,
  Timer,
  Target,
  Layers,
  Brain,
  Gauge,
  ArrowLeft,
  RotateCcw,
  AlertTriangle,
  Sparkles,
  ListChecks,
  Dna,
  FlaskConical,
  Calculator,
  Atom,
  BookOpen,
  TrendingUp,
  Check,
  X,
} from 'lucide-react'
import { toast } from 'sonner'

import { useAppStore } from '@/lib/store'
import { MathText } from '@/components/exam-prep/math'
import type {
  ExamSession,
  Question,
  QuestionAttempt,
  Difficulty,
  BloomLevel,
} from '@/lib/types'
import { cn } from '@/lib/utils'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Switch } from '@/components/ui/switch'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Separator } from '@/components/ui/separator'

// ============================================================================
// Types & helpers
// ============================================================================

/**
 * ExamSession in the type system does not include questionIds, but we extend
 * it at runtime so that the active exam and the results review can render the
 * exact subset of questions that were sampled at build time (post-shuffle,
 * post-slice). The extra field survives the endExam spread + IDB round-trip.
 */
type ExamSessionWithIds = ExamSession & { questionIds?: string[] }

const GRADE_OPTIONS = ['9', '10', '11', '12']
const QUESTION_COUNT_OPTIONS: Array<number | 'all'> = [10, 20, 30, 50, 'all']
const TIME_LIMIT_OPTIONS: Array<number | null> = [15, 30, 45, 60, 90, null]

function fmtDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`
  if (m > 0) return `${m}m ${String(s).padStart(2, '0')}s`
  return `${s}s`
}

function fmtTimer(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function subjectIcon(subject: string) {
  const s = subject.toLowerCase()
  if (s.includes('bio')) return Dna
  if (s.includes('chem')) return FlaskConical
  if (s.includes('math') || s.includes('calc')) return Calculator
  if (s.includes('phys')) return Atom
  return BookOpen
}

function difficultyColor(d: Difficulty): string {
  if (d === 'easy') return 'text-success'
  if (d === 'medium') return 'text-warning'
  return 'text-destructive'
}

function bloomColor(b: BloomLevel | null): string {
  if (!b) return 'text-muted-foreground'
  switch (b) {
    case 'Remember':
    case 'Understand':
      return 'text-success'
    case 'Apply':
      return 'text-primary'
    case 'Analyse':
      return 'text-secondary'
    case 'Evaluate':
      return 'text-warning'
    case 'Create':
      return 'text-destructive'
  }
}

// ============================================================================
// Main export — sub-state router
// ============================================================================

export function ExamView() {
  const view = useAppStore((s) => s.view)
  const viewParams = useAppStore((s) => s.viewParams)
  const examSession = useAppStore((s) => s.examSession) as
    | ExamSessionWithIds
    | null

  // 1. Results review
  if (view === 'exam-results' && viewParams.session) {
    return (
      <ExamResults session={viewParams.session as ExamSessionWithIds} />
    )
  }
  // 2. Active exam
  if (examSession) {
    return <ActiveExam session={examSession} />
  }
  // 3. Builder
  return <ExamBuilder />
}

// ============================================================================
// Sub-state 1: Session Builder
// ============================================================================

function ExamBuilder() {
  const tree = useAppStore((s) => s.tree)
  const questions = useAppStore((s) => s.questions)
  const settings = useAppStore((s) => s.settings)
  const startExam = useAppStore((s) => s.startExam)
  const setView = useAppStore((s) => s.setView)

  const [subjects, setSubjects] = React.useState<string[]>([])
  const [grades, setGrades] = React.useState<string[]>([])
  const [allUnits, setAllUnits] = React.useState(true)
  const [units, setUnits] = React.useState<string[]>([])
  const [questionCount, setQuestionCount] = React.useState<number | 'all'>(20)
  const [timeLimit, setTimeLimit] = React.useState<number | null>(
    settings.defaultExamTimeMin ?? 30
  )
  const [randomize, setRandomize] = React.useState(true)

  const toggleSubject = (s: string) =>
    setSubjects((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    )

  const toggleGrade = (g: string) =>
    setGrades((prev) =>
      prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]
    )

  const toggleUnit = (u: string) =>
    setUnits((prev) =>
      prev.includes(u) ? prev.filter((x) => x !== u) : [...prev, u]
    )

  // Available units depend on selected subjects (and grades if any)
  const availableUnits = React.useMemo(() => {
    if (subjects.length === 0) return [] as string[]
    const set = new Set<string>()
    for (const subj of tree) {
      if (!subjects.includes(subj.subject)) continue
      for (const g of subj.grades) {
        if (grades.length && !grades.includes(g.grade)) continue
        for (const u of g.units) set.add(u.unit)
      }
    }
    return Array.from(set).sort()
  }, [tree, subjects, grades])

  // Reset units selection if it contains units no longer available
  React.useEffect(() => {
    if (allUnits) return
    setUnits((prev) => prev.filter((u) => availableUnits.includes(u)))
  }, [availableUnits, allUnits])

  // Matching question count + subject breakdown
  const matchingQuestions = React.useMemo(() => {
    return questions.filter((q) => {
      if (subjects.length && !subjects.includes(q.subject)) return false
      if (grades.length && !grades.includes(q.grade)) return false
      if (!allUnits && units.length && !units.includes(q.unit)) return false
      return true
    })
  }, [questions, subjects, grades, units, allUnits])

  const subjectBreakdown = React.useMemo(() => {
    const m = new Map<string, number>()
    for (const q of matchingQuestions) {
      m.set(q.subject, (m.get(q.subject) || 0) + 1)
    }
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1])
  }, [matchingQuestions])

  const matchCount = matchingQuestions.length
  const canStart = matchCount > 0

  const handleStart = () => {
    if (!canStart) return
    let qs = matchingQuestions
    if (randomize) qs = shuffle(qs)
    if (questionCount !== 'all') qs = qs.slice(0, questionCount)

    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `exam_${Date.now()}_${Math.random().toString(36).slice(2)}`

    const session: ExamSessionWithIds = {
      id,
      startedAt: Date.now(),
      completedAt: null,
      durationMs: 0,
      subjects:
        subjects.length > 0
          ? subjects
          : Array.from(new Set(qs.map((q) => q.subject))),
      grades:
        grades.length > 0
          ? grades
          : Array.from(new Set(qs.map((q) => q.grade))),
      units: allUnits ? [] : units,
      questionCount: qs.length,
      attempts: [],
      score: 0,
      timeLimitMin: timeLimit,
      questionIds: qs.map((q) => q.question_id),
    }
    toast.success(`Starting exam with ${qs.length} questions`)
    startExam(session as ExamSession)
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        {/* Header */}
        <header className="mb-8 animate-fade-in">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setView('dashboard')}
            className="mb-4 -ml-2 h-9 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Dashboard
          </Button>
          <div className="flex items-start gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary sm:size-14">
              <Timer className="size-6 sm:size-7" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Timed Exam Mode
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground sm:text-base">
                Build a custom exam from your question bank. Answer under timed
                conditions, then review your performance question by question.
              </p>
            </div>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left: config */}
          <div className="space-y-6 lg:col-span-2">
            {/* Subjects */}
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Layers className="size-4 text-primary" />
                  Subjects
                </CardTitle>
                <CardDescription>
                  Select one or more subjects to include in the exam.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {tree.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No subjects available.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {tree.map((subj) => {
                      const selected = subjects.includes(subj.subject)
                      const Icon = subjectIcon(subj.subject)
                      return (
                        <button
                          key={subj.subject}
                          type="button"
                          onClick={() => toggleSubject(subj.subject)}
                          aria-pressed={selected}
                          className={cn(
                            'flex min-h-[52px] items-center gap-3 rounded-lg border p-3 text-left transition-colors',
                            'hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            selected
                              ? 'border-primary bg-primary/5 ring-1 ring-primary'
                              : 'border-border bg-card'
                          )}
                        >
                          <div
                            className={cn(
                              'flex size-9 shrink-0 items-center justify-center rounded-md',
                              selected
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-muted text-muted-foreground'
                            )}
                          >
                            <Icon className="size-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium">
                              {subj.subject}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {subj.count} questions
                            </p>
                          </div>
                          {selected && (
                            <Check className="size-4 shrink-0 text-primary" />
                          )}
                        </button>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Grades */}
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-base">
                  <TrendingUp className="size-4 text-secondary" />
                  Grades
                </CardTitle>
                <CardDescription>
                  Select one or more grade levels.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {GRADE_OPTIONS.map((g) => {
                    const selected = grades.includes(g)
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => toggleGrade(g)}
                        aria-pressed={selected}
                        className={cn(
                          'flex min-h-[48px] flex-col items-center justify-center rounded-lg border px-3 py-2 text-sm font-medium transition-colors',
                          'hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          selected
                            ? 'border-secondary bg-secondary/10 text-secondary ring-1 ring-secondary'
                            : 'border-border bg-card text-foreground'
                        )}
                      >
                        <span className="text-lg font-bold leading-tight">
                          {g}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Grade
                        </span>
                      </button>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Units */}
            <Card>
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <BookOpen className="size-4 text-accent-foreground" />
                      Units
                    </CardTitle>
                    <CardDescription>
                      {subjects.length === 0
                        ? 'Select subjects first to enable unit filtering.'
                        : allUnits
                          ? 'All units from your selected subjects will be included.'
                          : 'Pick specific units from your selected subjects.'}
                    </CardDescription>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <label
                      htmlFor="all-units"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      All
                    </label>
                    <Switch
                      id="all-units"
                      checked={allUnits}
                      onCheckedChange={setAllUnits}
                      disabled={subjects.length === 0}
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {!allUnits && (
                  <ScrollArea className="max-h-72 rounded-lg border border-border p-2">
                    {availableUnits.length === 0 ? (
                      <p className="p-4 text-sm text-muted-foreground">
                        No units available for the selected subjects/grades.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-1 p-1 sm:grid-cols-2">
                        {availableUnits.map((u) => {
                          const checked = units.includes(u)
                          return (
                            <label
                              key={u}
                              className={cn(
                                'flex min-h-[44px] cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent/50',
                                checked && 'bg-accent/40'
                              )}
                            >
                              <Checkbox
                                checked={checked}
                                onCheckedChange={() => toggleUnit(u)}
                              />
                              <span className="truncate">{u}</span>
                            </label>
                          )
                        })}
                      </div>
                    )}
                  </ScrollArea>
                )}
                {allUnits && (
                  <div className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
                    Including every unit from your selected subjects.
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Question count */}
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ListChecks className="size-4 text-primary" />
                  Question Count
                </CardTitle>
                <CardDescription>
                  How many questions to draw from the matching pool.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {QUESTION_COUNT_OPTIONS.map((opt) => {
                    const selected = questionCount === opt
                    return (
                      <button
                        key={String(opt)}
                        type="button"
                        onClick={() => setQuestionCount(opt)}
                        aria-pressed={selected}
                        className={cn(
                          'min-h-[44px] rounded-lg border px-4 py-2 text-sm font-medium transition-colors',
                          'hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          selected
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-card'
                        )}
                      >
                        {opt === 'all' ? 'All matching' : opt}
                      </button>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Time limit */}
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Clock className="size-4 text-warning" />
                  Time Limit
                </CardTitle>
                <CardDescription>
                  The exam auto-submits when the timer runs out.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {TIME_LIMIT_OPTIONS.map((opt) => {
                    const selected = timeLimit === opt
                    return (
                      <button
                        key={String(opt)}
                        type="button"
                        onClick={() => setTimeLimit(opt)}
                        aria-pressed={selected}
                        className={cn(
                          'min-h-[44px] rounded-lg border px-4 py-2 text-sm font-medium transition-colors',
                          'hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          selected
                            ? 'border-warning bg-warning/15 text-warning-foreground'
                            : 'border-border bg-card'
                        )}
                      >
                        {opt === null ? 'Unlimited' : `${opt} min`}
                      </button>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Randomize */}
            <Card>
              <CardContent className="flex items-center justify-between gap-4 pt-6">
                <div>
                  <p className="font-medium">Randomize question order</p>
                  <p className="text-sm text-muted-foreground">
                    Shuffle the matching questions before sampling.
                  </p>
                </div>
                <Switch checked={randomize} onCheckedChange={setRandomize} />
              </CardContent>
            </Card>
          </div>

          {/* Right: live preview & start */}
          <div className="lg:col-span-1">
            <div className="lg:sticky lg:top-6">
              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Sparkles className="size-4 text-primary" />
                    Live Preview
                  </CardTitle>
                  <CardDescription>
                    Updates as you change your selection.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-lg bg-primary/5 p-4 text-center ring-1 ring-primary/20">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      Questions match
                    </p>
                    <p className="mt-1 text-3xl font-bold text-primary">
                      {matchCount}
                    </p>
                  </div>

                  {subjectBreakdown.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        By subject
                      </p>
                      <div className="space-y-1.5">
                        {subjectBreakdown.map(([subj, count]) => (
                          <div
                            key={subj}
                            className="flex items-center justify-between text-sm"
                          >
                            <span className="truncate text-muted-foreground">
                              {subj}
                            </span>
                            <Badge variant="secondary" className="font-mono">
                              {count}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {!canStart && (
                    <div className="flex items-start gap-2 rounded-lg border border-dashed border-border bg-muted/30 p-3 text-sm text-muted-foreground">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                      <span>
                        No questions match your selection. Try selecting more
                        subjects or grades.
                      </span>
                    </div>
                  )}

                  <Separator />

                  <div className="space-y-1.5 text-sm">
                    <Row label="Subjects" value={String(subjects.length)} />
                    <Row label="Grades" value={String(grades.length)} />
                    <Row
                      label="Units"
                      value={
                        allUnits
                          ? 'All'
                          : `${units.length} of ${availableUnits.length}`
                      }
                    />
                    <Row
                      label="Questions"
                      value={
                        questionCount === 'all'
                          ? `All ${matchCount}`
                          : `Min(${questionCount}, ${matchCount})`
                      }
                    />
                    <Row
                      label="Time"
                      value={
                        timeLimit === null ? 'Unlimited' : `${timeLimit} min`
                      }
                    />
                  </div>

                  <Button
                    onClick={handleStart}
                    disabled={!canStart}
                    className="h-12 w-full text-base"
                    size="lg"
                  >
                    <Timer className="size-5" />
                    Start Exam
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  )
}

// ============================================================================
// Sub-state 2: Active Exam
// ============================================================================

function ActiveExam({ session }: { session: ExamSessionWithIds }) {
  const questionIds = session.questionIds ?? []
  const total = questionIds.length

  const questionsById = useAppStore((s) => s.questionsById)
  const examIndex = useAppStore((s) => s.examIndex)
  const examSelect = useAppStore((s) => s.examSelect)
  const examNext = useAppStore((s) => s.examNext)
  const examPrev = useAppStore((s) => s.examPrev)
  const examSetIndex = useAppStore((s) => s.examSetIndex)
  const endExam = useAppStore((s) => s.endExam)

  // Local answer map (persists across navigation; store resets selectedAnswer)
  const [answers, setAnswers] = React.useState<Record<string, string>>({})
  const [marked, setMarked] = React.useState<Record<string, boolean>>({})
  const [submitOpen, setSubmitOpen] = React.useState(false)
  const [navOpen, setNavOpen] = React.useState(false)

  // Timer
  const isUnlimited = session.timeLimitMin === null
  const [timeMs, setTimeMs] = React.useState<number>(
    isUnlimited ? 0 : (session.timeLimitMin as number) * 60_000
  )
  const startTimeRef = React.useRef<number>(session.startedAt)
  const submittedRef = React.useRef(false)

  const currentQid = questionIds[examIndex] ?? ''
  const currentQ = questionsById.get(currentQid)
  const currentSelected = currentQid ? answers[currentQid] ?? null : null
  const currentMarked = currentQid ? !!marked[currentQid] : false

  // --- Submit handler (plain function; React Compiler memoizes) ----------
  function handleSubmit() {
    if (submittedRef.current) return
    submittedRef.current = true
    const durationMs = Date.now() - startTimeRef.current
    const avgTimePerQ = total > 0 ? Math.floor(durationMs / total) : 0
    const attempts: QuestionAttempt[] = questionIds
      .map((qid): QuestionAttempt | null => {
        const q = questionsById.get(qid)
        if (!q) return null
        const selected = answers[qid] ?? ''
        const correct = !!selected && selected === q.correct_answer
        return {
          questionId: qid,
          subject: q.subject,
          grade: q.grade,
          unit: q.unit,
          section: q.section,
          difficulty: q.difficulty_level,
          bloomLevel: q.bloom_level,
          mcqType: q.mcq_type,
          selectedAnswer: selected,
          correct,
          timestamp: Date.now(),
          timeSpentMs: avgTimePerQ,
          examSessionId: session.id,
        }
      })
      .filter((a): a is QuestionAttempt => a !== null)

    const score = attempts.filter((a) => a.correct).length
    toast.success(`Exam submitted! Score: ${score} / ${attempts.length}`)
    void endExam(attempts, score)
  }

  // --- Timer effect (ticks every second, single mount) ------------------
  React.useEffect(() => {
    const interval = setInterval(() => {
      setTimeMs((prev) =>
        isUnlimited ? prev + 1000 : Math.max(0, prev - 1000)
      )
    }, 1000)
    return () => clearInterval(interval)
  }, [isUnlimited])

  // --- Auto-submit watcher (fires when countdown hits 0) -----------------
  React.useEffect(() => {
    if (isUnlimited) return
    if (timeMs > 0) return
    if (submittedRef.current) return
    toast.info('Time is up! Submitting your exam.')
    handleSubmit()
  }, [timeMs, isUnlimited])

  // --- Selection & navigation (plain functions; React Compiler memoizes) --
  function handleSelect(answer: string) {
    if (!currentQid) return
    setAnswers((prev) => ({ ...prev, [currentQid]: answer }))
    // mirror to store for any external consumers
    examSelect(answer)
  }

  function handleNext() {
    if (examIndex >= total - 1) return
    examNext()
  }

  function handlePrev() {
    if (examIndex <= 0) return
    examPrev()
  }

  function handleJump(i: number) {
    if (i < 0 || i >= total) return
    examSetIndex(i)
    setNavOpen(false)
  }

  function toggleMark() {
    if (!currentQid) return
    setMarked((prev) => ({ ...prev, [currentQid]: !prev[currentQid] }))
  }

  // --- Keyboard shortcuts ----------------------------------------------
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (submitOpen || navOpen) return
      const t = e.target as HTMLElement | null
      if (t) {
        const tag = t.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || t.isContentEditable) {
          return
        }
      }
      if (!currentQ) return
      if (e.key >= '1' && e.key <= '4') {
        const idx = parseInt(e.key, 10) - 1
        const optKeys = Object.keys(currentQ.options).sort()
        if (optKeys[idx]) {
          e.preventDefault()
          handleSelect(optKeys[idx])
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        handleNext()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        handlePrev()
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault()
        toggleMark()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [currentQ, submitOpen, navOpen])

  // Counts
  const answeredCount = Object.keys(answers).length
  const markedCount = Object.values(marked).filter(Boolean).length
  const unansweredCount = total - answeredCount

  // Timer color
  const timerLow = !isUnlimited && timeMs <= 60_000
  const timerCrit = !isUnlimited && timeMs <= 15_000

  if (!currentQ) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <Card className="max-w-md">
          <CardContent className="pt-6 text-center">
            <AlertTriangle className="mx-auto size-10 text-warning" />
            <p className="mt-4 font-medium">This exam has no questions.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              The session may have been corrupted. Please start a new exam.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const options = Object.entries(currentQ.options).sort(([a], [b]) =>
    a.localeCompare(b)
  )

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Top bar */}
      <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/75">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="hidden font-medium sm:inline">Question</span>
            <span className="font-mono text-foreground">
              {examIndex + 1}
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="font-mono">{total}</span>
          </div>

          <div className="mx-auto flex items-center gap-2">
            <div
              className={cn(
                'flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-lg font-bold tabular-nums sm:text-xl',
                timerCrit
                  ? 'border-destructive bg-destructive/10 text-destructive'
                  : timerLow
                    ? 'border-warning bg-warning/10 text-warning-foreground'
                    : 'border-border bg-card text-foreground'
              )}
              aria-live="polite"
              aria-label={
                isUnlimited
                  ? `Elapsed time ${fmtTimer(timeMs)}`
                  : `Time remaining ${fmtTimer(timeMs)}`
              }
            >
              <Clock className="size-4" />
              {isUnlimited ? (
                <span>{fmtTimer(timeMs)}</span>
              ) : (
                <span>{fmtTimer(timeMs)}</span>
              )}
            </div>
          </div>

          {/* Mobile nav trigger */}
          <Sheet open={navOpen} onOpenChange={setNavOpen}>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="ml-auto h-10 px-3 lg:hidden"
                aria-label="Open question navigator"
              >
                <Grid3x3 className="size-4" />
                <span className="font-mono text-xs">
                  {answeredCount}/{total}
                </span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[300px] sm:max-w-xs">
              <SheetHeader>
                <SheetTitle>Question Navigator</SheetTitle>
              </SheetHeader>
              <Navigator
                questionIds={questionIds}
                answers={answers}
                marked={marked}
                currentIndex={examIndex}
                onJump={handleJump}
              />
            </SheetContent>
          </Sheet>

          <Button
            variant="ghost"
            size="sm"
            onClick={toggleMark}
            className={cn(
              'ml-auto hidden h-10 lg:inline-flex',
              currentMarked && 'text-warning'
            )}
          >
            {currentMarked ? (
              <Flag className="size-4" />
            ) : (
              <FlagOff className="size-4" />
            )}
            {currentMarked ? 'Marked' : 'Mark'}
          </Button>
        </div>
      </header>

      {/* Main grid: question + desktop navigator */}
      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-6 px-4 py-6 sm:px-6">
        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-3xl">
            {/* Progress */}
            <div className="mb-4">
              <div className="mb-1.5 flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  Answered{' '}
                  <span className="font-mono font-medium text-foreground">
                    {answeredCount}
                  </span>{' '}
                  / {total}
                </span>
                {markedCount > 0 && (
                  <span className="flex items-center gap-1 text-warning">
                    <Flag className="size-3" />
                    {markedCount} marked
                  </span>
                )}
              </div>
              <Progress value={(answeredCount / total) * 100} className="h-1.5" />
            </div>

            <Card className="animate-fade-in">
              <CardContent className="space-y-6 p-5 sm:p-8">
                {/* Question header */}
                <div className="flex items-start justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="font-mono">
                      Q{examIndex + 1} of {total}
                    </Badge>
                    <Badge
                      variant="secondary"
                      className={difficultyColor(currentQ.difficulty_level)}
                    >
                      {currentQ.difficulty_level}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={bloomColor(currentQ.bloom_level)}
                    >
                      {currentQ.bloom_level ?? '—'}
                    </Badge>
                    <Badge variant="outline" className="text-muted-foreground">
                      {currentQ.subject}
                    </Badge>
                  </div>
                  <Button
                    variant={currentMarked ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={toggleMark}
                    className={cn(
                      'h-9 shrink-0',
                      currentMarked && 'text-warning'
                    )}
                    aria-pressed={currentMarked}
                    aria-label={
                      currentMarked ? 'Unmark for review' : 'Mark for review'
                    }
                  >
                    {currentMarked ? (
                      <Flag className="size-4" />
                    ) : (
                      <FlagOff className="size-4" />
                    )}
                    <span className="hidden sm:inline">
                      {currentMarked ? 'Marked' : 'Mark'}
                    </span>
                  </Button>
                </div>

                {/* Question text */}
                <div className="text-base leading-relaxed sm:text-lg">
                  <MathText>{currentQ.question}</MathText>
                </div>

                {/* Options */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {options.map(([key, val]) => {
                    const selected = currentSelected === key
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleSelect(key)}
                        aria-pressed={selected}
                        className={cn(
                          'group flex min-h-[60px] items-start gap-3 rounded-lg border p-3 text-left transition-all',
                          'hover:border-primary/50 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          selected
                            ? 'border-primary bg-primary/5 ring-2 ring-primary'
                            : 'border-border bg-card'
                        )}
                      >
                        <span
                          className={cn(
                            'flex size-7 shrink-0 items-center justify-center rounded-full border text-sm font-bold transition-colors',
                            selected
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border bg-muted text-muted-foreground group-hover:border-primary/50'
                          )}
                        >
                          {key}
                        </span>
                        <span className="flex-1 text-sm leading-relaxed sm:text-base">
                          <MathText>{val}</MathText>
                        </span>
                      </button>
                    )
                  })}
                </div>

                {/* Hint about keyboard */}
                <p className="hidden text-xs text-muted-foreground sm:block">
                  Tip: press <kbd className="rounded bg-muted px-1 py-0.5 font-mono">1</kbd>–
                  <kbd className="rounded bg-muted px-1 py-0.5 font-mono">4</kbd> to
                  select, <kbd className="rounded bg-muted px-1 py-0.5 font-mono">←</kbd>/
                  <kbd className="rounded bg-muted px-1 py-0.5 font-mono">→</kbd> to
                  navigate, <kbd className="rounded bg-muted px-1 py-0.5 font-mono">M</kbd> to mark.
                </p>
              </CardContent>
            </Card>
          </div>
        </main>

        {/* Desktop navigator sidebar */}
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="sticky top-24">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Grid3x3 className="size-4 text-primary" />
                  Navigator
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Navigator
                  questionIds={questionIds}
                  answers={answers}
                  marked={marked}
                  currentIndex={examIndex}
                  onJump={handleJump}
                />
              </CardContent>
            </Card>
          </div>
        </aside>
      </div>

      {/* Bottom bar */}
      <footer className="sticky bottom-0 z-20 border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/75">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-3 sm:px-6">
          <Button
            variant="outline"
            onClick={handlePrev}
            disabled={examIndex <= 0}
            className="h-11 flex-1 sm:flex-none sm:px-6"
          >
            <ChevronLeft className="size-4" />
            Previous
          </Button>

          <Button
            onClick={handleNext}
            disabled={examIndex >= total - 1}
            className="h-11 flex-1 sm:flex-none sm:px-6"
          >
            Next
            <ChevronRight className="size-4" />
          </Button>

          <Button
            variant="destructive"
            onClick={() => setSubmitOpen(true)}
            className="h-11 flex-1 sm:flex-none sm:px-6"
          >
            <CheckCircle2 className="size-4" />
            Submit
          </Button>
        </div>
      </footer>

      {/* Submit confirmation */}
      <AlertDialog open={submitOpen} onOpenChange={setSubmitOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit exam?</AlertDialogTitle>
            <AlertDialogDescription>
              {unansweredCount > 0 ? (
                <>
                  You have{' '}
                  <span className="font-semibold text-warning">
                    {unansweredCount} unanswered
                  </span>{' '}
                  {unansweredCount === 1 ? 'question' : 'questions'} remaining.
                  Unanswered questions will be marked incorrect.
                </>
              ) : (
                <>All questions have been answered. Ready to submit?</>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-11">Keep going</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setSubmitOpen(false)
                handleSubmit()
              }}
              className="h-11"
            >
              Submit now
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

// ---- Navigator sub-component (shared by desktop sidebar + mobile sheet) ----
function Navigator({
  questionIds,
  answers,
  marked,
  currentIndex,
  onJump,
}: {
  questionIds: string[]
  answers: Record<string, string>
  marked: Record<string, boolean>
  currentIndex: number
  onJump: (i: number) => void
}) {
  const answeredCount = Object.keys(answers).length
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          {answeredCount} / {questionIds.length} answered
        </span>
      </div>
      <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-5">
        {questionIds.map((qid, i) => {
          const answered = !!answers[qid]
          const isCurrent = i === currentIndex
          const isMarked = !!marked[qid]
          return (
            <button
              key={qid + i}
              type="button"
              onClick={() => onJump(i)}
              aria-label={`Question ${i + 1}${answered ? ' (answered)' : ' (unanswered)'}${isMarked ? ' (marked)' : ''}`}
              aria-current={isCurrent ? 'true' : undefined}
              className={cn(
                'relative flex size-9 items-center justify-center rounded-md border text-xs font-medium transition-colors',
                'hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isCurrent
                  ? 'border-primary ring-2 ring-primary ring-offset-1 ring-offset-background'
                  : answered
                    ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90'
                    : 'border-border bg-muted/50 text-muted-foreground hover:bg-muted'
              )}
            >
              {i + 1}
              {isMarked && (
                <span className="absolute -right-1 -top-1 flex size-3.5 items-center justify-center rounded-full bg-warning text-warning-foreground">
                  <Flag className="size-2.5" />
                </span>
              )}
            </button>
          )
        })}
      </div>
      <div className="space-y-1.5 pt-1 text-xs">
        <LegendRow
          swatch="border-primary bg-primary"
          label="Answered"
        />
        <LegendRow
          swatch="border-border bg-muted/50"
          label="Unanswered"
        />
        <LegendRow
          swatch="border-primary ring-2 ring-primary"
          label="Current"
        />
        <LegendRow
          swatch="border-warning bg-warning"
          label="Marked (corner dot)"
          isDot
        />
      </div>
    </div>
  )
}

function LegendRow({
  swatch,
  label,
  isDot = false,
}: {
  swatch: string
  label: string
  isDot?: boolean
}) {
  return (
    <div className="flex items-center gap-2">
      <span
        className={cn(
          isDot ? 'size-3 rounded-full' : 'size-4 rounded border',
          swatch
        )}
      />
      <span className="text-muted-foreground">{label}</span>
    </div>
  )
}

// ============================================================================
// Sub-state 3: Results Review
// ============================================================================

function ExamResults({ session }: { session: ExamSessionWithIds }) {
  const attempts = session.attempts
  const questionIds = session.questionIds ?? []
  const total = session.questionCount || questionIds.length || attempts.length

  const questionsById = useAppStore((s) => s.questionsById)
  const setView = useAppStore((s) => s.setView)
  const startPractice = useAppStore((s) => s.startPractice)

  const [filter, setFilter] = React.useState<
    'all' | 'correct' | 'incorrect' | 'unanswered'
  >('all')

  // Build a quick lookup: questionId -> attempt (if answered)
  const attemptByQid = React.useMemo(() => {
    const m = new Map<string, QuestionAttempt>()
    for (const a of attempts) m.set(a.questionId, a)
    return m
  }, [attempts])

  const correctCount = attempts.filter((a) => a.correct).length
  const answeredCount = attempts.filter((a) => !!a.selectedAnswer).length
  const unansweredCount = Math.max(0, total - answeredCount)
  const incorrectCount = answeredCount - correctCount
  const scorePct = total > 0 ? Math.round((correctCount / total) * 100) : 0
  const pass = scorePct >= 60
  const durationMs = (session.completedAt ?? Date.now()) - session.startedAt
  const avgTimePerQ = total > 0 ? Math.floor(durationMs / total) : 0

  // ---- Breakdowns ----
  const bySubject = React.useMemo(() => {
    return breakdownBy(attempts, (a) => a.subject)
  }, [attempts])

  const byDifficulty = React.useMemo(() => {
    return breakdownBy(attempts, (a) => a.difficulty).sort(
      (a, b) => difficultyRank(a.key) - difficultyRank(b.key)
    )
  }, [attempts])

  const byBloom = React.useMemo(() => {
    return breakdownBy(attempts, (a) => a.bloomLevel ?? '—')
  }, [attempts])

  // ---- Filtered review list ----
  const filteredIds = React.useMemo(() => {
    return questionIds.filter((qid) => {
      const a = attemptByQid.get(qid)
      const answered = !!a && !!a.selectedAnswer
      if (filter === 'all') return true
      if (filter === 'correct') return !!a && a.correct
      if (filter === 'incorrect') return answered && !a!.correct
      if (filter === 'unanswered') return !answered
      return true
    })
  }, [questionIds, attemptByQid, filter])

  // ---- Actions ----
  const handleBackToDashboard = () => setView('dashboard')

  const handleNewExam = () => setView('exam')

  const handleReviewWrong = () => {
    const wrongIds = attempts
      .filter((a) => !!a.selectedAnswer && !a.correct)
      .map((a) => a.questionId)
    if (wrongIds.length === 0) {
      toast.info('No wrong answers to review.')
      return
    }
    startPractice({
      questionIds: wrongIds,
      title: `Wrong Answers · ${session.id.slice(0, 6)}`,
      shuffle: true,
      timeLimitMin: null,
      source: 'wrong',
    })
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        {/* Header */}
        <header className="mb-6 animate-fade-in">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleBackToDashboard}
            className="mb-3 -ml-2 h-9 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Dashboard
          </Button>
          <div className="flex items-start gap-4">
            <div
              className={cn(
                'flex size-12 shrink-0 items-center justify-center rounded-xl sm:size-14',
                pass
                  ? 'bg-success/15 text-success'
                  : 'bg-destructive/15 text-destructive'
              )}
            >
              <Trophy className="size-6 sm:size-7" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Exam Results
              </h1>
              <p className="mt-1 text-sm text-muted-foreground sm:text-base">
                {pass ? "You passed! Here's the full breakdown." : 'Below the pass threshold — review and try again.'}
              </p>
            </div>
            <Badge
              variant="outline"
              className={cn(
                'hidden shrink-0 px-3 py-1 text-sm font-semibold sm:inline-flex',
                pass
                  ? 'border-success text-success'
                  : 'border-destructive text-destructive'
              )}
            >
              {pass ? 'PASSED' : 'FAILED'}
            </Badge>
          </div>
        </header>

        {/* Score summary */}
        <Card className="mb-6 overflow-hidden">
          <CardContent className="p-6 sm:p-8">
            <div className="grid gap-6 sm:grid-cols-3">
              {/* Big score */}
              <div className="flex flex-col items-center justify-center text-center sm:border-r sm:border-border">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Score
                </p>
                <p
                  className={cn(
                    'mt-1 text-5xl font-bold tabular-nums sm:text-6xl',
                    pass ? 'text-success' : 'text-destructive'
                  )}
                >
                  {scorePct}%
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {correctCount} / {total} correct
                </p>
              </div>

              {/* Time + pass */}
              <div className="flex flex-col justify-center gap-3 sm:border-r sm:border-border sm:pl-6">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Time taken
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-lg font-semibold">
                    <Timer className="size-4 text-primary" />
                    {fmtDuration(durationMs)}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Avg / question
                  </p>
                  <p className="mt-1 text-lg font-semibold">
                    {fmtDuration(avgTimePerQ)}
                  </p>
                </div>
              </div>

              {/* Counts */}
              <div className="grid grid-cols-3 gap-2 sm:pl-6">
                <CountTile
                  icon={CheckCircle2}
                  label="Correct"
                  value={correctCount}
                  className="bg-success/10 text-success"
                />
                <CountTile
                  icon={XCircle}
                  label="Wrong"
                  value={incorrectCount}
                  className="bg-destructive/10 text-destructive"
                />
                <CountTile
                  icon={CircleDashed}
                  label="Skipped"
                  value={unansweredCount}
                  className="bg-muted text-muted-foreground"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Performance breakdown */}
        <section className="mb-6">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
            <Gauge className="size-5 text-secondary" />
            Performance Breakdown
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            <BreakdownCard
              title="By Subject"
              icon={Layers}
              accent="text-primary"
              rows={bySubject}
            />
            <BreakdownCard
              title="By Difficulty"
              icon={Target}
              accent="text-warning"
              rows={byDifficulty}
            />
            <BreakdownCard
              title="By Bloom Level"
              icon={Brain}
              accent="text-secondary"
              rows={byBloom}
            />
          </div>
        </section>

        {/* Review questions */}
        <section className="mb-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <ListChecks className="size-5 text-primary" />
              Review Questions
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'correct', 'incorrect', 'unanswered'] as const).map(
                (f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    aria-pressed={filter === f}
                    className={cn(
                      'min-h-[36px] rounded-full border px-3 py-1 text-xs font-medium capitalize transition-colors',
                      'hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      filter === f
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card text-muted-foreground'
                    )}
                  >
                    {f}
                    {f === 'all' && ` (${total})`}
                    {f === 'correct' && ` (${correctCount})`}
                    {f === 'incorrect' && ` (${incorrectCount})`}
                    {f === 'unanswered' && ` (${unansweredCount})`}
                  </button>
                )
              )}
            </div>
          </div>

          {filteredIds.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                <Sparkles className="size-10 text-primary" />
                <p className="font-medium">Perfect score! 🎉</p>
                <p className="text-sm text-muted-foreground">
                  No wrong answers to review under this filter.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {filteredIds.map((qid, i) => {
                const q = questionsById.get(qid)
                if (!q) return null
                const a = attemptByQid.get(qid)
                const answered = !!a && !!a.selectedAnswer
                const isCorrect = !!a && a.correct
                return (
                  <ReviewItem
                    key={qid + i}
                    number={questionIds.indexOf(qid) + 1}
                    question={q}
                    attempt={a}
                    answered={answered}
                    correct={isCorrect}
                  />
                )
              })}
            </div>
          )}
        </section>

        {/* Actions */}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            onClick={handleBackToDashboard}
            variant="outline"
            className="h-12 flex-1"
          >
            <ArrowLeft className="size-4" />
            Back to Dashboard
          </Button>
          <Button
            onClick={handleReviewWrong}
            variant="secondary"
            className="h-12 flex-1"
            disabled={incorrectCount === 0}
          >
            <RotateCcw className="size-4" />
            Review Wrong Answers
            {incorrectCount > 0 && (
              <Badge
                variant="secondary"
                className="ml-1 bg-secondary-foreground/15 text-secondary-foreground"
              >
                {incorrectCount}
              </Badge>
            )}
          </Button>
          <Button
            onClick={handleNewExam}
            className="h-12 flex-1"
          >
            <Timer className="size-4" />
            New Exam
          </Button>
        </div>
      </div>
    </div>
  )
}

// ---- Results sub-components ----

function CountTile({
  icon: Icon,
  label,
  value,
  className,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: number
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-lg p-3 text-center',
        className
      )}
    >
      <Icon className="size-5" />
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      <p className="text-[10px] uppercase tracking-wide opacity-80">{label}</p>
    </div>
  )
}

interface BreakdownRow {
  key: string
  correct: number
  total: number
}

function breakdownBy(
  attempts: QuestionAttempt[],
  keyFn: (a: QuestionAttempt) => string
): BreakdownRow[] {
  const m = new Map<string, BreakdownRow>()
  for (const a of attempts) {
    const k = keyFn(a)
    if (!k) continue
    const row = m.get(k) ?? { key: k, correct: 0, total: 0 }
    row.total++
    if (a.correct) row.correct++
    m.set(k, row)
  }
  return Array.from(m.values()).sort((a, b) => b.total - a.total)
}

function difficultyRank(d: string): number {
  if (d === 'easy') return 0
  if (d === 'medium') return 1
  if (d === 'hard') return 2
  return 3
}

function BreakdownCard({
  title,
  icon: Icon,
  accent,
  rows,
}: {
  title: string
  icon: React.ComponentType<{ className?: string }>
  accent: string
  rows: BreakdownRow[]
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Icon className={cn('size-4', accent)} />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            No data
          </p>
        ) : (
          <div className="space-y-3">
            {rows.map((row) => {
              const pct =
                row.total > 0 ? Math.round((row.correct / row.total) * 100) : 0
              return (
                <div key={row.key}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="truncate font-medium capitalize">
                      {row.key}
                    </span>
                    <span className="font-mono text-muted-foreground">
                      {row.correct}/{row.total} · {pct}%
                    </span>
                  </div>
                  <Progress
                    value={pct}
                    className={cn(
                      'h-1.5',
                      pct >= 80
                        ? '[&>div]:bg-success'
                        : pct >= 60
                          ? '[&>div]:bg-primary'
                          : pct >= 40
                            ? '[&>div]:bg-warning'
                            : '[&>div]:bg-destructive'
                    )}
                  />
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function ReviewItem({
  number,
  question,
  attempt,
  answered,
  correct,
}: {
  number: number
  question: Question
  attempt: QuestionAttempt | undefined
  answered: boolean
  correct: boolean
}) {
  const options = Object.entries(question.options).sort(([a], [b]) =>
    a.localeCompare(b)
  )
  const selected = attempt?.selectedAnswer
  const correctAnswer = question.correct_answer

  const explanation =
    question.explanations_tiered?.intermediate ??
    question.explanations_tiered?.concept_summary ??
    question.explanation ??
    null

  const status = !answered
    ? 'unanswered'
    : correct
      ? 'correct'
      : 'incorrect'

  return (
    <Card
      className={cn(
        'overflow-hidden',
        status === 'correct' && 'border-success/40',
        status === 'incorrect' && 'border-destructive/40',
        status === 'unanswered' && 'border-warning/40'
      )}
    >
      <CardContent className="space-y-4 p-4 sm:p-5">
        {/* Header */}
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="font-mono">
            Q{number}
          </Badge>
          <Badge
            variant="secondary"
            className={difficultyColor(question.difficulty_level)}
          >
            {question.difficulty_level}
          </Badge>
          <Badge variant="outline" className="text-muted-foreground">
            {question.subject} · G{question.grade}
          </Badge>
          <span className="ml-auto flex items-center gap-1.5 text-sm font-medium">
            {status === 'correct' && (
              <>
                <CheckCircle2 className="size-4 text-success" />
                <span className="text-success">Correct</span>
              </>
            )}
            {status === 'incorrect' && (
              <>
                <XCircle className="size-4 text-destructive" />
                <span className="text-destructive">Incorrect</span>
              </>
            )}
            {status === 'unanswered' && (
              <>
                <CircleDashed className="size-4 text-warning" />
                <span className="text-warning">Unanswered</span>
              </>
            )}
          </span>
        </div>

        {/* Question */}
        <div className="text-sm leading-relaxed sm:text-base">
          <MathText>{question.question}</MathText>
        </div>

        {/* Options */}
        <div className="space-y-2">
          {options.map(([key, val]) => {
            const isCorrect = key === correctAnswer
            const isSelected = key === selected
            return (
              <div
                key={key}
                className={cn(
                  'flex items-start gap-3 rounded-lg border p-3 text-sm',
                  isCorrect
                    ? 'border-success bg-success/10'
                    : isSelected
                      ? 'border-destructive bg-destructive/10'
                      : 'border-border bg-muted/30'
                )}
              >
                <span
                  className={cn(
                    'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                    isCorrect
                      ? 'bg-success text-success-foreground'
                      : isSelected
                        ? 'bg-destructive text-destructive-foreground'
                        : 'bg-muted text-muted-foreground'
                  )}
                >
                  {key}
                </span>
                <span className="flex-1">
                  <MathText>{val}</MathText>
                </span>
                {isCorrect && (
                  <Check className="size-4 shrink-0 text-success" />
                )}
                {isSelected && !isCorrect && (
                  <X className="size-4 shrink-0 text-destructive" />
                )}
              </div>
            )
          })}
        </div>

        {/* Answer summary */}
        <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
          <div className="rounded-md bg-muted/50 px-3 py-2">
            <span className="text-muted-foreground">Your answer: </span>
            <span
              className={cn(
                'font-mono font-medium',
                answered
                  ? correct
                    ? 'text-success'
                    : 'text-destructive'
                  : 'text-warning'
              )}
            >
              {answered ? selected : '— Not answered —'}
            </span>
          </div>
          <div className="rounded-md bg-muted/50 px-3 py-2">
            <span className="text-muted-foreground">Correct answer: </span>
            <span className="font-mono font-medium text-success">
              {correctAnswer}
            </span>
          </div>
        </div>

        {/* Explanation */}
        {explanation && (
          <div className="rounded-md border border-primary/20 bg-primary/5 p-3">
            <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
              <Sparkles className="size-3" />
              Explanation
            </p>
            <div className="text-sm leading-relaxed text-foreground">
              <MathText>{explanation}</MathText>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
