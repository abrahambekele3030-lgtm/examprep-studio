'use client'

import * as React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAppStore } from '@/lib/store'
import type { Question, QuestionAttempt } from '@/lib/types'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/components/ui/collapsible'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  BookOpen,
  Dna,
  FlaskConical,
  Calculator,
  Atom,
  RotateCw,
  Eye,
  EyeOff,
  Target,
  StickyNote,
  Bookmark,
  Clock,
  CheckCircle2,
  XCircle,
  Layers,
  Sparkles,
  Lightbulb,
  Calendar,
  PlayCircle,
} from 'lucide-react'
import { MathText } from './math'
import { cn } from '@/lib/utils'

// ===== Types =====

interface WrongQuestion {
  question: Question
  wrongAttempts: QuestionAttempt[]
  allAttempts: QuestionAttempt[]
  correctSinceFirstWrong: number
  lastAttempt: QuestionAttempt
  firstWrongAt: number
  lastWrongAttempt: QuestionAttempt
  mastered: boolean
  reattempted: boolean
}

interface RevisionNote {
  questionId: string
  subject: string
  grade: string
  unit: string
  note: string
}

// ===== Helpers =====

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts
  const sec = Math.floor(diff / 1000)
  if (sec < 60) return 'just now'
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m ago`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}h ago`
  const day = Math.floor(hr / 24)
  if (day < 7) return `${day}d ago`
  const wk = Math.floor(day / 7)
  if (wk < 5) return `${wk}w ago`
  const mo = Math.floor(day / 30)
  if (mo < 12) return `${mo}mo ago`
  return `${Math.floor(day / 365)}y ago`
}

type SubjectStyle = {
  Icon: React.ComponentType<{ className?: string }>
  fg: string
  bg: string
  badge: string
}

function getSubjectStyle(subject: string): SubjectStyle {
  const s = subject.toLowerCase()
  if (s.includes('bio'))
    return { Icon: Dna, fg: 'text-success', bg: 'bg-success/10', badge: 'bg-success/15 text-success border-success/30' }
  if (s.includes('chem'))
    return { Icon: FlaskConical, fg: 'text-warning', bg: 'bg-warning/15', badge: 'bg-warning/20 text-warning border-warning/40' }
  if (s.includes('math'))
    return { Icon: Calculator, fg: 'text-primary', bg: 'bg-primary/10', badge: 'bg-primary/15 text-primary border-primary/30' }
  if (s.includes('phys'))
    return { Icon: Atom, fg: 'text-secondary', bg: 'bg-secondary/10', badge: 'bg-secondary/15 text-secondary border-secondary/40' }
  return { Icon: BookOpen, fg: 'text-primary', bg: 'bg-primary/10', badge: 'bg-muted text-foreground border-border' }
}

type Tint = 'primary' | 'success' | 'warning' | 'destructive'

const TINTS: Record<Tint, { bg: string; fg: string }> = {
  primary: { bg: 'bg-primary/10', fg: 'text-primary' },
  success: { bg: 'bg-success/15', fg: 'text-success' },
  warning: { bg: 'bg-warning/15', fg: 'text-warning' },
  destructive: { bg: 'bg-destructive/10', fg: 'text-destructive' },
}

// ===== Main component =====

export function RevisionView() {
  const questionsById = useAppStore((s) => s.questionsById)
  const attempts = useAppStore((s) => s.attempts)
  const notes = useAppStore((s) => s.notes)
  const bookmarks = useAppStore((s) => s.bookmarks)
  const srs = useAppStore((s) => s.srs)
  const setView = useAppStore((s) => s.setView)
  const startPractice = useAppStore((s) => s.startPractice)

  // Build wrong-questions data
  const { wrongData, stats } = React.useMemo(() => {
    const byQuestion = new Map<string, QuestionAttempt[]>()
    for (const a of attempts) {
      const arr = byQuestion.get(a.questionId) || []
      arr.push(a)
      byQuestion.set(a.questionId, arr)
    }

    const wrong: WrongQuestion[] = []
    for (const [qid, atts] of byQuestion.entries()) {
      const wrongAtts = atts.filter((a) => !a.correct)
      if (wrongAtts.length === 0) continue
      const q = questionsById.get(qid)
      if (!q) continue

      const sorted = [...atts].sort((a, b) => a.timestamp - b.timestamp)
      const firstWrong = sorted.find((a) => !a.correct)!
      const firstWrongAt = firstWrong.timestamp
      const correctSince = sorted.filter(
        (a) => a.correct && a.timestamp >= firstWrongAt,
      ).length
      const lastAtt = sorted[sorted.length - 1]
      const lastWrong = [...wrongAtts].sort((a, b) => b.timestamp - a.timestamp)[0]
      const mastered = correctSince >= 3
      const reattempted = sorted.some((a) => a.timestamp > firstWrongAt)

      wrong.push({
        question: q,
        wrongAttempts: wrongAtts,
        allAttempts: sorted,
        correctSinceFirstWrong: correctSince,
        lastAttempt: lastAtt,
        firstWrongAt,
        lastWrongAttempt: lastWrong,
        mastered,
        reattempted,
      })
    }

    wrong.sort((a, b) => b.lastAttempt.timestamp - a.lastAttempt.timestamp)

    const stats = {
      totalWrong: wrong.length,
      reattempted: wrong.filter((w) => w.reattempted).length,
      mastered: wrong.filter((w) => w.mastered).length,
      notesWritten: notes.size,
    }

    return { wrongData: wrong, stats }
  }, [attempts, questionsById, notes])

  // Group wrong questions by Subject > Unit > Section
  const groupedWrong = React.useMemo(() => {
    const tree = new Map<string, Map<string, Map<string, WrongQuestion[]>>>()
    for (const w of wrongData) {
      const subject = w.question.subject
      const unit = w.question.unit || 'Uncategorized'
      const section = w.question.section || 'Uncategorized'
      if (!tree.has(subject)) tree.set(subject, new Map())
      const unitMap = tree.get(subject)!
      if (!unitMap.has(unit)) unitMap.set(unit, new Map())
      const sectionMap = unitMap.get(unit)!
      if (!sectionMap.has(section)) sectionMap.set(section, [])
      sectionMap.get(section)!.push(w)
    }
    return tree
  }, [wrongData])

  // Misconceptions aggregated from wrong questions, by subject
  const misconceptionsBySubject = React.useMemo(() => {
    const map = new Map<string, string[]>()
    for (const w of wrongData) {
      const ms = w.question.explanations_tiered?.misconceptions || []
      if (ms.length === 0) continue
      const subject = w.question.subject
      if (!map.has(subject)) map.set(subject, [])
      const existing = map.get(subject)!
      for (const m of ms) {
        if (!existing.includes(m)) existing.push(m)
      }
    }
    return map
  }, [wrongData])

  // Revision notes from attempted questions
  const revisionNotes = React.useMemo<RevisionNote[]>(() => {
    const attemptedIds = new Set(attempts.map((a) => a.questionId))
    const out: RevisionNote[] = []
    for (const qid of attemptedIds) {
      const q = questionsById.get(qid)
      if (!q) continue
      const note =
        q.explanations_tiered?.revision_note?.trim() ||
        q.publishing_metadata?.revision_note?.trim() ||
        ''
      if (!note) continue
      out.push({
        questionId: qid,
        subject: q.subject,
        grade: q.grade,
        unit: q.unit,
        note,
      })
    }
    out.sort((a, b) => a.subject.localeCompare(b.subject) || a.questionId.localeCompare(b.questionId))
    return out
  }, [attempts, questionsById])

  // SRS due count
  const srsDueCount = React.useMemo(() => {
    const now = Date.now()
    let count = 0
    for (const sched of srs.values()) {
      if (sched.dueDate <= now) count++
    }
    return count
  }, [srs])

  // Handlers
  const handleBack = React.useCallback(() => setView('dashboard'), [setView])

  const handleReattemptAll = React.useCallback(() => {
    const ids = wrongData.map((w) => w.question.question_id)
    if (ids.length === 0) return
    startPractice({
      questionIds: ids,
      title: 'Re-attempt all wrong answers',
      shuffle: true,
      timeLimitMin: null,
      source: 'wrong',
    })
  }, [wrongData, startPractice])

  const handleReattemptOne = React.useCallback(
    (qid: string) => {
      startPractice({
        questionIds: [qid],
        title: `Re-attempt: ${qid}`,
        shuffle: false,
        timeLimitMin: null,
        source: 'wrong',
      })
    },
    [startPractice],
  )

  const handlePracticeWrongRecent = React.useCallback(() => {
    const thirtyDaysAgo = Date.now() - 30 * 86400000
    const recent = wrongData.filter((w) => w.lastAttempt.timestamp >= thirtyDaysAgo)
    if (recent.length === 0) return
    const shuffled = [...recent].sort(() => Math.random() - 0.5)
    const picked = shuffled.slice(0, Math.min(10, recent.length))
    startPractice({
      questionIds: picked.map((w) => w.question.question_id),
      title: 'Quick review: recent wrong answers',
      shuffle: true,
      timeLimitMin: null,
      source: 'wrong',
    })
  }, [wrongData, startPractice])

  const handlePracticeSrsDue = React.useCallback(() => {
    const now = Date.now()
    const dueIds: string[] = []
    for (const [qid, sched] of srs.entries()) {
      if (sched.dueDate <= now) dueIds.push(qid)
    }
    if (dueIds.length === 0) return
    startPractice({
      questionIds: dueIds,
      title: 'SRS: Due today',
      shuffle: true,
      timeLimitMin: null,
      source: 'srs',
    })
  }, [srs, startPractice])

  const handlePracticeBookmarks = React.useCallback(() => {
    const ids = Array.from(bookmarks.values()).map((b) => b.questionId)
    if (ids.length === 0) return
    startPractice({
      questionIds: ids,
      title: 'My bookmarks',
      shuffle: true,
      timeLimitMin: null,
      source: 'random',
    })
  }, [bookmarks, startPractice])

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 space-y-8">
        {/* Top bar */}
        <div className="flex items-start gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="size-11 shrink-0"
            onClick={handleBack}
            aria-label="Back to dashboard"
          >
            <ArrowLeft className="size-5" />
          </Button>
          <div className="pt-1.5 space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
              <Target className="size-7 text-primary" />
              Revision Hub
            </h1>
            <p className="text-sm text-muted-foreground">
              Review your wrong answers, misconceptions, and revision notes.
            </p>
          </div>
        </div>

        {/* Stats row */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard icon={XCircle} tint="destructive" label="Total wrong" value={stats.totalWrong} />
          <StatCard icon={RotateCw} tint="primary" label="Re-attempted" value={stats.reattempted} />
          <StatCard icon={CheckCircle2} tint="success" label="Mastered" value={stats.mastered} />
          <StatCard icon={StickyNote} tint="warning" label="Notes written" value={stats.notesWritten} />
        </section>

        {/* Quick Review */}
        <section className="space-y-3">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Sparkles className="size-5 text-primary" />
            Quick Review
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <QuickReviewButton
              icon={Clock}
              title="Recent wrong"
              subtitle="10 random from last 30 days"
              onClick={handlePracticeWrongRecent}
              disabled={wrongData.length === 0}
            />
            <QuickReviewButton
              icon={Calendar}
              title="Due today (SRS)"
              subtitle={`${srsDueCount} ${srsDueCount === 1 ? 'question' : 'questions'} due`}
              onClick={handlePracticeSrsDue}
              disabled={srsDueCount === 0}
            />
            <QuickReviewButton
              icon={Bookmark}
              title="My bookmarks"
              subtitle={`${bookmarks.size} ${bookmarks.size === 1 ? 'bookmark' : 'bookmarks'}`}
              onClick={handlePracticeBookmarks}
              disabled={bookmarks.size === 0}
            />
          </div>
        </section>

        {/* Empty state OR main content */}
        {wrongData.length === 0 ? (
          <Card className="p-8 text-center space-y-3">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-success/15">
              <Sparkles className="size-7 text-success" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-semibold">No wrong answers yet!</h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Keep practicing to build your revision journal. Wrong answers will appear here so
                you can review and master them.
              </p>
            </div>
            <Button className="h-11" onClick={() => setView('browse')}>
              <BookOpen className="size-4" /> Start practicing
            </Button>
          </Card>
        ) : (
          <>
            {/* Wrong Answer Journal */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <Layers className="size-5 text-primary" />
                  Wrong Answer Journal
                </h2>
                <Button className="h-11" onClick={handleReattemptAll}>
                  <RotateCw className="size-4" /> Re-attempt all wrong
                </Button>
              </div>
              <div className="space-y-2">
                {Array.from(groupedWrong.entries()).map(([subject, unitMap]) => (
                  <SubjectGroup
                    key={subject}
                    subject={subject}
                    unitMap={unitMap}
                    onReattempt={handleReattemptOne}
                  />
                ))}
              </div>
            </section>

            {/* Misconception Review */}
            {misconceptionsBySubject.size > 0 && (
              <section className="space-y-3">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <AlertTriangle className="size-5 text-warning" />
                  Misconception Review
                </h2>
                <MisconceptionReview misconceptionsBySubject={misconceptionsBySubject} />
              </section>
            )}

            {/* Revision Notes */}
            {revisionNotes.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <StickyNote className="size-5 text-primary" />
                  Revision Notes
                </h2>
                <RevisionNotesSection notes={revisionNotes} />
              </section>
            )}
          </>
        )}
      </div>
    </div>
  )
}

// ===== StatCard =====

function StatCard({
  icon: Icon,
  tint,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>
  tint: Tint
  label: string
  value: number
}) {
  const t = TINTS[tint]
  return (
    <Card className="p-4 gap-0">
      <div className="flex items-center gap-3">
        <div className={cn('flex size-10 shrink-0 items-center justify-center rounded-lg', t.bg)}>
          <Icon className={cn('size-5', t.fg)} />
        </div>
        <div className="min-w-0">
          <div className="text-2xl font-bold leading-none">{value}</div>
          <div className="text-xs text-muted-foreground mt-1 truncate">{label}</div>
        </div>
      </div>
    </Card>
  )
}

// ===== Quick Review Button =====

function QuickReviewButton({
  icon: Icon,
  title,
  subtitle,
  onClick,
  disabled,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  subtitle: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'group text-left rounded-xl border bg-card p-4 transition-all min-h-[88px]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        disabled
          ? 'opacity-50 cursor-not-allowed'
          : 'hover:border-primary/40 hover:shadow-md cursor-pointer',
      )}
    >
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
          <Icon className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-sm">{title}</div>
          <div className="text-xs text-muted-foreground mt-0.5">{subtitle}</div>
        </div>
        <PlayCircle className="size-5 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
      </div>
    </button>
  )
}

// ===== Subject Group (collapsible) =====

function SubjectGroup({
  subject,
  unitMap,
  onReattempt,
}: {
  subject: string
  unitMap: Map<string, Map<string, WrongQuestion[]>>
  onReattempt: (qid: string) => void
}) {
  const [open, setOpen] = React.useState(true)
  const style = getSubjectStyle(subject)
  const totalCount = Array.from(unitMap.values()).reduce(
    (sum, sectionMap) =>
      sum + Array.from(sectionMap.values()).reduce((s, arr) => s + arr.length, 0),
    0,
  )

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div className="rounded-lg border bg-card overflow-hidden">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="w-full flex items-center justify-between gap-2 p-3 hover:bg-muted/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className={cn('flex size-8 shrink-0 items-center justify-center rounded-md', style.bg)}>
                <style.Icon className={cn('size-4', style.fg)} />
              </div>
              <span className="font-semibold truncate">{subject}</span>
              <Badge variant="outline" className="text-xs shrink-0">
                {totalCount} {totalCount === 1 ? 'wrong' : 'wrong'}
              </Badge>
            </div>
            <ChevronDown
              className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
            />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="px-3 pb-3 pt-1 space-y-2 border-t border-border/60">
            {Array.from(unitMap.entries()).map(([unit, sectionMap]) => (
              <UnitGroup
                key={unit}
                unit={unit}
                sectionMap={sectionMap}
                onReattempt={onReattempt}
              />
            ))}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  )
}

// ===== Unit Group (collapsible) =====

function UnitGroup({
  unit,
  sectionMap,
  onReattempt,
}: {
  unit: string
  sectionMap: Map<string, WrongQuestion[]>
  onReattempt: (qid: string) => void
}) {
  const [open, setOpen] = React.useState(false)
  const totalCount = Array.from(sectionMap.values()).reduce((s, arr) => s + arr.length, 0)

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div className="rounded-md border bg-background/50">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="w-full flex items-center justify-between gap-2 p-2.5 hover:bg-muted/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            <div className="flex items-center gap-2 min-w-0">
              <ChevronRight
                className={cn('size-3.5 shrink-0 text-muted-foreground transition-transform', open && 'rotate-90')}
              />
              <span className="text-sm font-medium truncate">{unit}</span>
              <Badge variant="outline" className="text-xs shrink-0">
                {totalCount}
              </Badge>
            </div>
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="px-2.5 pb-2.5 pt-0.5 space-y-2">
            {Array.from(sectionMap.entries()).map(([section, items]) => (
              <SectionGroup
                key={section}
                section={section}
                items={items}
                onReattempt={onReattempt}
              />
            ))}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  )
}

// ===== Section Group (collapsible) =====

function SectionGroup({
  section,
  items,
  onReattempt,
}: {
  section: string
  items: WrongQuestion[]
  onReattempt: (qid: string) => void
}) {
  const [open, setOpen] = React.useState(false)

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div className="rounded-md border border-border/60 bg-background">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="w-full flex items-center justify-between gap-2 p-2 hover:bg-muted/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            <div className="flex items-center gap-2 min-w-0">
              <ChevronRight
                className={cn('size-3 shrink-0 text-muted-foreground transition-transform', open && 'rotate-90')}
              />
              <span className="text-xs font-medium text-muted-foreground truncate uppercase tracking-wide">
                {section}
              </span>
              <Badge variant="outline" className="text-xs shrink-0">
                {items.length}
              </Badge>
            </div>
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="px-2 pb-2 pt-0.5 space-y-2">
            {items.map((w) => (
              <WrongQuestionRow key={w.question.question_id} w={w} onReattempt={onReattempt} />
            ))}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  )
}

// ===== Wrong Question Row =====

function WrongQuestionRow({
  w,
  onReattempt,
}: {
  w: WrongQuestion
  onReattempt: (qid: string) => void
}) {
  const [expanded, setExpanded] = React.useState(false)
  const q = w.question
  const wrongAnswerText = q.options?.[w.lastWrongAttempt.selectedAnswer]
  const correctAnswerText = q.options?.[q.correct_answer]

  return (
    <motion.div
      layout
      className="rounded-md border border-border/70 bg-card p-3 space-y-2.5"
    >
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="font-mono text-[11px] text-muted-foreground">{q.question_id}</span>
            {w.mastered && (
              <Badge
                variant="outline"
                className="text-[10px] py-0 h-5 text-success border-success/40 bg-success/10"
              >
                <CheckCircle2 className="size-2.5" /> Mastered
              </Badge>
            )}
            {w.reattempted && !w.mastered && (
              <Badge
                variant="outline"
                className="text-[10px] py-0 h-5 text-primary border-primary/30 bg-primary/10"
              >
                <RotateCw className="size-2.5" /> Re-attempted
              </Badge>
            )}
          </div>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="text-left text-sm leading-snug line-clamp-2 hover:text-primary transition-colors focus-visible:outline-none focus-visible:underline"
          >
            <MathText>{q.question}</MathText>
          </button>
        </div>
      </div>

      {/* Wrong → Correct answer chips */}
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="inline-flex items-center gap-1 rounded-md bg-destructive/10 text-destructive px-2 py-1 font-medium">
          <XCircle className="size-3 shrink-0" />
          <span className="font-mono">{w.lastWrongAttempt.selectedAnswer}</span>
          {wrongAnswerText && (
            <span className="truncate max-w-[140px] text-destructive/80">· {wrongAnswerText}</span>
          )}
        </span>
        <ChevronRight className="size-3 text-muted-foreground shrink-0" />
        <span className="inline-flex items-center gap-1 rounded-md bg-success/10 text-success px-2 py-1 font-medium">
          <CheckCircle2 className="size-3 shrink-0" />
          <span className="font-mono">{q.correct_answer}</span>
          {correctAnswerText && (
            <span className="truncate max-w-[140px] text-success/80">· {correctAnswerText}</span>
          )}
        </span>
      </div>

      {/* Stats row */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <XCircle className="size-3" /> Wrong: {w.wrongAttempts.length}×
        </span>
        <span className="inline-flex items-center gap-1">
          <CheckCircle2 className="size-3" /> Correct since: {w.correctSinceFirstWrong}×
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock className="size-3" /> {formatRelativeTime(w.lastAttempt.timestamp)}
        </span>
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <Button
          size="sm"
          className="h-9"
          onClick={() => onReattempt(q.question_id)}
        >
          <RotateCw className="size-3.5" /> Re-attempt
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-9"
          onClick={() => setExpanded((e) => !e)}
        >
          {expanded ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
          {expanded ? 'Hide explanation' : 'View explanation'}
        </Button>
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <ExpandedExplanation question={q} lastWrong={w.lastWrongAttempt} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

// ===== Expanded Explanation =====

function ExpandedExplanation({
  question,
  lastWrong,
}: {
  question: Question
  lastWrong: QuestionAttempt
}) {
  const tiered = question.explanations_tiered
  return (
    <div className="mt-1 space-y-3 rounded-md border border-border/70 bg-muted/30 p-3">
      {/* Full question */}
      <div>
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1">
          Question
        </div>
        <MathText className="text-sm leading-relaxed">{question.question}</MathText>
      </div>

      {/* Options */}
      <div className="space-y-1.5">
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Options</div>
        {Object.entries(question.options || {}).map(([key, text]) => {
          const isCorrect = key === question.correct_answer
          const isWrongSelected = key === lastWrong.selectedAnswer
          return (
            <div
              key={key}
              className={cn(
                'flex items-start gap-2 rounded-md border p-2 text-sm',
                isCorrect && 'border-success/40 bg-success/10',
                isWrongSelected && !isCorrect && 'border-destructive/40 bg-destructive/10',
                !isCorrect && !isWrongSelected && 'border-border bg-card',
              )}
            >
              <span className="font-mono font-semibold shrink-0">{key}.</span>
              <span className="flex-1">
                <MathText>{text}</MathText>
              </span>
              {isCorrect && <CheckCircle2 className="size-4 text-success shrink-0 mt-0.5" />}
              {isWrongSelected && !isCorrect && (
                <XCircle className="size-4 text-destructive shrink-0 mt-0.5" />
              )}
            </div>
          )
        })}
      </div>

      {/* Explanation */}
      {question.explanation && (
        <div>
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1">
            Explanation
          </div>
          <MathText className="text-sm leading-relaxed">{question.explanation}</MathText>
        </div>
      )}

      {/* Hint */}
      {question.hint && (
        <div className="rounded-md border border-warning/30 bg-warning/5 p-2.5">
          <div className="text-[11px] uppercase tracking-wide text-warning mb-1 flex items-center gap-1">
            <Lightbulb className="size-3" /> Hint
          </div>
          <MathText className="text-sm leading-relaxed">{question.hint}</MathText>
        </div>
      )}

      {/* Tiered explanations */}
      {tiered && (
        <>
          {tiered.definition && (
            <div>
              <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1">
                Definition
              </div>
              <MathText className="text-sm leading-relaxed">{tiered.definition}</MathText>
            </div>
          )}
          {tiered.concept_summary && (
            <div>
              <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1">
                Concept summary
              </div>
              <MathText className="text-sm leading-relaxed">{tiered.concept_summary}</MathText>
            </div>
          )}
          {tiered.misconceptions && tiered.misconceptions.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] uppercase tracking-wide text-warning flex items-center gap-1">
                <AlertTriangle className="size-3" /> Common misconceptions
              </div>
              {tiered.misconceptions.map((m, i) => (
                <Alert key={i} className="border-warning/40 bg-warning/10 py-2">
                  <AlertTriangle className="size-4 text-warning" />
                  <AlertDescription className="text-sm">
                    <MathText>{m}</MathText>
                  </AlertDescription>
                </Alert>
              ))}
            </div>
          )}
          {tiered.revision_note && (
            <div className="rounded-md border border-primary/30 bg-primary/5 p-2.5">
              <div className="text-[11px] uppercase tracking-wide text-primary mb-1 flex items-center gap-1">
                <StickyNote className="size-3" /> Revision note
              </div>
              <MathText className="text-sm leading-relaxed">{tiered.revision_note}</MathText>
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ===== Misconception Review =====

function MisconceptionReview({
  misconceptionsBySubject,
}: {
  misconceptionsBySubject: Map<string, string[]>
}) {
  const [open, setOpen] = React.useState(false)
  const totalCount = Array.from(misconceptionsBySubject.values()).reduce(
    (s, arr) => s + arr.length,
    0,
  )

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div className="rounded-xl border border-warning/30 bg-warning/5 overflow-hidden">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="w-full flex items-center justify-between gap-2 p-4 hover:bg-warning/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="size-5 text-warning shrink-0" />
              <div className="text-left min-w-0">
                <div className="font-semibold text-sm">
                  {totalCount} {totalCount === 1 ? 'misconception' : 'misconceptions'} across{' '}
                  {misconceptionsBySubject.size} {misconceptionsBySubject.size === 1 ? 'subject' : 'subjects'}
                </div>
                <div className="text-xs text-muted-foreground">
                  Common pitfalls aggregated from your wrong answers
                </div>
              </div>
            </div>
            <ChevronDown
              className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
            />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="px-4 pb-4 space-y-4 border-t border-warning/20">
            {Array.from(misconceptionsBySubject.entries()).map(([subject, misconceptions]) => {
              const style = getSubjectStyle(subject)
              return (
                <div key={subject} className="space-y-2 pt-3">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <div className={cn('flex size-6 items-center justify-center rounded', style.bg)}>
                      <style.Icon className={cn('size-3.5', style.fg)} />
                    </div>
                    {subject}
                    <Badge variant="outline" className="text-xs">
                      {misconceptions.length}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    {misconceptions.map((m, i) => (
                      <Alert key={i} className="border-warning/40 bg-card">
                        <AlertTriangle className="size-4 text-warning" />
                        <AlertDescription className="text-sm leading-relaxed">
                          <MathText>{m}</MathText>
                        </AlertDescription>
                      </Alert>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  )
}

// ===== Revision Notes Section =====

function RevisionNotesSection({ notes }: { notes: RevisionNote[] }) {
  const [subjectFilter, setSubjectFilter] = React.useState<string>('all')

  const subjects = React.useMemo(() => {
    const set = new Set<string>()
    for (const n of notes) set.add(n.subject)
    return Array.from(set).sort()
  }, [notes])

  const filtered = React.useMemo(() => {
    if (subjectFilter === 'all') return notes
    return notes.filter((n) => n.subject === subjectFilter)
  }, [notes, subjectFilter])

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end gap-2">
        <Select value={subjectFilter} onValueChange={setSubjectFilter}>
          <SelectTrigger className="h-9 w-[180px]" aria-label="Filter notes by subject">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All subjects</SelectItem>
            {subjects.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filtered.length === 0 ? (
          <Card className="col-span-full p-6 text-center text-sm text-muted-foreground">
            No revision notes for this subject.
          </Card>
        ) : (
          filtered.map((n, i) => {
            const style = getSubjectStyle(n.subject)
            return (
              <Card key={`${n.questionId}-${i}`} className="p-4 gap-2">
                <div className="flex items-start justify-between gap-2">
                  <Badge variant="outline" className={cn('text-xs gap-1', style.badge)}>
                    <style.Icon className="size-3" />
                    {n.subject}
                  </Badge>
                  <span className="font-mono text-[11px] text-muted-foreground">{n.questionId}</span>
                </div>
                <div className="text-sm leading-relaxed">
                  <MathText>{n.note}</MathText>
                </div>
                <div className="text-xs text-muted-foreground pt-1 border-t border-border/60 flex items-center gap-1">
                  <span className="truncate">{n.unit}</span>
                  <span>·</span>
                  <span>Grade {n.grade}</span>
                </div>
              </Card>
            )
          })
        )}
      </div>
    </div>
  )
}
