'use client'

import * as React from 'react'
import { motion } from 'framer-motion'
import { useAppStore } from '@/lib/store'
import type { Question, Difficulty, QuestionAttempt } from '@/lib/types'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  BookOpen,
  FlaskConical,
  Dna,
  Calculator,
  Atom,
  ChevronRight,
  ChevronLeft,
  ArrowLeft,
  Search,
  CheckCircle2,
  XCircle,
  Circle,
  Play,
  Star,
  FileQuestion,
} from 'lucide-react'
import { MathText } from './math'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 20

// ===== Subject styling =====
type SubjectStyle = {
  Icon: React.ComponentType<{ className?: string }>
  ring: string
  bg: string
  fg: string
  bar: string
}

const DEFAULT_SUBJECT_STYLE: SubjectStyle = {
  Icon: BookOpen,
  ring: 'hover:border-primary/40 hover:shadow-md',
  bg: 'bg-primary/10',
  fg: 'text-primary',
  bar: 'bg-primary',
}

function getSubjectStyle(subject: string): SubjectStyle {
  const s = subject.toLowerCase()
  if (s.includes('bio'))
    return {
      Icon: Dna,
      ring: 'hover:border-success/40 hover:shadow-md',
      bg: 'bg-success/10',
      fg: 'text-success',
      bar: 'bg-success',
    }
  if (s.includes('chem'))
    return {
      Icon: FlaskConical,
      ring: 'hover:border-warning/50 hover:shadow-md',
      bg: 'bg-warning/15',
      fg: 'text-warning',
      bar: 'bg-warning',
    }
  if (s.includes('math'))
    return {
      Icon: Calculator,
      ring: 'hover:border-primary/40 hover:shadow-md',
      bg: 'bg-primary/10',
      fg: 'text-primary',
      bar: 'bg-primary',
    }
  if (s.includes('phys'))
    return {
      Icon: Atom,
      ring: 'hover:border-secondary/50 hover:shadow-md',
      bg: 'bg-secondary/10',
      fg: 'text-secondary',
      bar: 'bg-secondary',
    }
  return DEFAULT_SUBJECT_STYLE
}

// ===== Status computation =====
type QStatus = 'correct' | 'incorrect' | 'new'

type AggBucket = { attempted: Set<string>; correct: Set<string> }

function useAttemptsAggregation(attempts: QuestionAttempt[]) {
  return React.useMemo(() => {
    const bySubject = new Map<string, AggBucket>()
    const byGrade = new Map<string, AggBucket>()
    const byUnit = new Map<string, AggBucket>()
    const byQuestion = new Map<string, QStatus>()

    const get = (m: Map<string, AggBucket>, k: string): AggBucket => {
      let v = m.get(k)
      if (!v) {
        v = { attempted: new Set(), correct: new Set() }
        m.set(k, v)
      }
      return v
    }

    for (const a of attempts) {
      const us = get(byUnit, `${a.subject}|${a.grade}|${a.unit}`)
      us.attempted.add(a.questionId)
      if (a.correct) us.correct.add(a.questionId)

      const gs = get(byGrade, `${a.subject}|${a.grade}`)
      gs.attempted.add(a.questionId)
      if (a.correct) gs.correct.add(a.questionId)

      const ss = get(bySubject, a.subject)
      ss.attempted.add(a.questionId)
      if (a.correct) ss.correct.add(a.questionId)

      // Question-level status: correct wins over incorrect
      const cur = byQuestion.get(a.questionId)
      if (a.correct) byQuestion.set(a.questionId, 'correct')
      else if (cur !== 'correct') byQuestion.set(a.questionId, 'incorrect')
    }

    return { bySubject, byGrade, byUnit, byQuestion }
  }, [attempts])
}

// ===== Main component =====
export function BrowseView() {
  const subject = useAppStore((s) => s.browseSubject)
  const grade = useAppStore((s) => s.browseGrade)
  const unit = useAppStore((s) => s.browseUnit)

  const level: 'subjects' | 'grades' | 'units' | 'questions' = subject
    ? grade
      ? unit
        ? 'questions'
        : 'units'
      : 'grades'
    : 'subjects'

  return (
    <motion.div
      key={level}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
    >
      {level === 'subjects' && <SubjectsLevel />}
      {level === 'grades' && subject && <GradesLevel subject={subject} />}
      {level === 'units' && subject && grade && (
        <UnitsLevel subject={subject} grade={grade} />
      )}
      {level === 'questions' && subject && grade && unit && (
        <QuestionsLevel subject={subject} grade={grade} unit={unit} />
      )}
    </motion.div>
  )
}

// ===== Breadcrumb header =====
function BrowseHeader({
  subject,
  grade,
  unit,
}: {
  subject: string | null
  grade: string | null
  unit: string | null
}) {
  const setBrowse = useAppStore((s) => s.setBrowse)

  const goBack = () => {
    if (unit) setBrowse(subject, grade, null)
    else if (grade) setBrowse(subject, null, null)
    else if (subject) setBrowse(null, null, null)
  }

  return (
    <div className="flex items-center gap-3 flex-wrap mb-5">
      {subject && (
        <Button
          variant="outline"
          size="icon"
          className="size-11 shrink-0 sm:hidden"
          onClick={goBack}
          aria-label="Go back"
        >
          <ArrowLeft className="size-5" />
        </Button>
      )}
      <Breadcrumb>
        <BreadcrumbList className="text-base flex-wrap">
          <BreadcrumbItem>
            {subject ? (
              <BreadcrumbLink asChild className="cursor-pointer font-medium">
                <button onClick={() => setBrowse(null, null, null)}>Browse</button>
              </BreadcrumbLink>
            ) : (
              <BreadcrumbPage className="font-medium">Browse</BreadcrumbPage>
            )}
          </BreadcrumbItem>
          {subject && (
            <>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {grade ? (
                  <BreadcrumbLink asChild className="cursor-pointer font-medium">
                    <button onClick={() => setBrowse(subject, null, null)}>{subject}</button>
                  </BreadcrumbLink>
                ) : (
                  <BreadcrumbPage className="font-medium">{subject}</BreadcrumbPage>
                )}
              </BreadcrumbItem>
            </>
          )}
          {subject && grade && (
            <>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {unit ? (
                  <BreadcrumbLink asChild className="cursor-pointer font-medium">
                    <button onClick={() => setBrowse(subject, grade, null)}>{grade}</button>
                  </BreadcrumbLink>
                ) : (
                  <BreadcrumbPage className="font-medium">{grade}</BreadcrumbPage>
                )}
              </BreadcrumbItem>
            </>
          )}
          {subject && grade && unit && (
            <>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage className="font-medium line-clamp-1 max-w-[40vw] sm:max-w-xs">
                  {unit}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </>
          )}
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  )
}

// ===== Level 1: Subjects =====
function SubjectsLevel() {
  const tree = useAppStore((s) => s.tree)
  const attempts = useAppStore((s) => s.attempts)
  const setBrowse = useAppStore((s) => s.setBrowse)
  const agg = useAttemptsAggregation(attempts)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Browse Questions</h1>
        <p className="text-muted-foreground mt-1">
          Explore the dataset by subject, grade, and unit.
        </p>
      </div>

      {tree.length === 0 ? (
        <EmptyState
          icon={<FileQuestion className="size-10" />}
          title="No data yet"
          description="Upload a dataset ZIP to start browsing questions."
        />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {tree.map((node, idx) => {
            const { Icon, bg, fg, bar, ring } = getSubjectStyle(node.subject)
            const stats = agg.bySubject.get(node.subject)
            const attemptedCount = stats?.attempted.size ?? 0
            const pct = node.count > 0 ? (attemptedCount / node.count) * 100 : 0
            return (
              <motion.div
                key={node.subject}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04, duration: 0.3 }}
              >
                <Card
                  role="button"
                  tabIndex={0}
                  onClick={() => setBrowse(node.subject, null, null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setBrowse(node.subject, null, null)
                    }
                  }}
                  className={cn(
                    'p-5 cursor-pointer transition-all card-hover',
                    ring
                  )}
                >
                  <div className={cn('size-11 rounded-xl flex items-center justify-center mb-3', bg)}>
                    <Icon className={cn('size-6', fg)} />
                  </div>
                  <h3 className="font-semibold text-base sm:text-lg leading-tight mb-1 line-clamp-2 min-h-[2.5rem]">
                    {node.subject}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {node.count.toLocaleString()} questions
                  </p>
                  <div className="mt-3">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-muted-foreground">Progress</span>
                      <span className="font-medium tabular-nums">{Math.round(pct)}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className={cn('h-full transition-all duration-700', bar)}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </Card>
              </motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ===== Level 2: Grades =====
function GradesLevel({ subject }: { subject: string }) {
  const tree = useAppStore((s) => s.tree)
  const attempts = useAppStore((s) => s.attempts)
  const setBrowse = useAppStore((s) => s.setBrowse)
  const agg = useAttemptsAggregation(attempts)
  const { Icon, bg, fg, bar, ring } = getSubjectStyle(subject)

  const subjectNode = tree.find((n) => n.subject === subject)

  if (!subjectNode) {
    return (
      <div className="space-y-6">
        <BrowseHeader subject={subject} grade={null} unit={null} />
        <EmptyState
          icon={<FileQuestion className="size-10" />}
          title="Subject not found"
          description="This subject has no questions."
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <BrowseHeader subject={subject} grade={null} unit={null} />
      <div className="flex items-center gap-3">
        <div className={cn('size-12 rounded-xl flex items-center justify-center', bg)}>
          <Icon className={cn('size-7', fg)} />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{subject}</h1>
          <p className="text-muted-foreground text-sm">
            {subjectNode.count.toLocaleString()} questions · {subjectNode.grades.length} grades
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {subjectNode.grades.map((g, idx) => {
          const stats = agg.byGrade.get(`${subject}|${g.grade}`)
          const attemptedCount = stats?.attempted.size ?? 0
          const pct = g.count > 0 ? (attemptedCount / g.count) * 100 : 0
          return (
            <motion.div
              key={g.grade}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04, duration: 0.3 }}
            >
              <Card
                role="button"
                tabIndex={0}
                onClick={() => setBrowse(subject, g.grade, null)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setBrowse(subject, g.grade, null)
                  }
                }}
                className={cn('p-5 cursor-pointer transition-all card-hover', ring)}
              >
                <div className="flex items-baseline gap-2 mb-3">
                  <span className="text-2xl sm:text-3xl font-bold tabular-nums">
                    {g.grade.replace(/^Grade\s*/i, '')}
                  </span>
                  <span className="text-xs text-muted-foreground">Grade</span>
                </div>
                <p className="text-sm text-muted-foreground mb-3">
                  {g.count.toLocaleString()} questions · {g.units.length} units
                </p>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted-foreground">Progress</span>
                    <span className="font-medium tabular-nums">{Math.round(pct)}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className={cn('h-full transition-all duration-700', bar)}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </Card>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}

// ===== Level 3: Units =====
function UnitsLevel({ subject, grade }: { subject: string; grade: string }) {
  const tree = useAppStore((s) => s.tree)
  const attempts = useAppStore((s) => s.attempts)
  const setBrowse = useAppStore((s) => s.setBrowse)
  const startPractice = useAppStore((s) => s.startPractice)
  const questions = useAppStore((s) => s.questions)
  const agg = useAttemptsAggregation(attempts)

  const subjectNode = tree.find((n) => n.subject === subject)
  const gradeNode = subjectNode?.grades.find((g) => g.grade === grade)

  // Map of unit -> questionIds (for starting practice)
  const unitQuestionIds = React.useMemo(() => {
    const m = new Map<string, string[]>()
    for (const q of questions) {
      if (q.subject === subject && q.grade === grade) {
        const arr = m.get(q.unit)
        if (arr) arr.push(q.question_id)
        else m.set(q.unit, [q.question_id])
      }
    }
    return m
  }, [questions, subject, grade])

  if (!gradeNode) {
    return (
      <div className="space-y-6">
        <BrowseHeader subject={subject} grade={grade} unit={null} />
        <EmptyState
          icon={<FileQuestion className="size-10" />}
          title="Grade not found"
          description="This grade has no questions for this subject."
        />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <BrowseHeader subject={subject} grade={grade} unit={null} />
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          {subject} · Grade {grade.replace(/^Grade\s*/i, '')}
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          {gradeNode.count.toLocaleString()} questions across {gradeNode.units.length} units
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
        {gradeNode.units.map((u, idx) => {
          const stats = agg.byUnit.get(`${subject}|${grade}|${u.unit}`)
          const attemptedCount = stats?.attempted.size ?? 0
          const correctCount = stats?.correct.size ?? 0
          const pct = u.count > 0 ? (attemptedCount / u.count) * 100 : 0
          const acc = attemptedCount > 0 ? (correctCount / attemptedCount) * 100 : null
          const ids = unitQuestionIds.get(u.unit) ?? []
          return (
            <motion.div
              key={u.unit}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03, duration: 0.25 }}
            >
              <Card className="p-5 card-hover hover:shadow-md transition-all group">
                <button
                  onClick={() => setBrowse(subject, grade, u.unit)}
                  className="text-left w-full"
                  aria-label={`Browse ${u.unit}`}
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <h3 className="font-semibold text-base leading-tight line-clamp-2">
                      {u.unit}
                    </h3>
                    <Badge variant="outline" className="shrink-0">
                      {u.count} Q
                    </Badge>
                  </div>
                  <div className="mb-2">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-muted-foreground">Attempted</span>
                      <span className="font-medium tabular-nums">
                        {attemptedCount} / {u.count} · {Math.round(pct)}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all duration-700"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  {acc !== null && (
                    <p className="text-xs text-muted-foreground">
                      Accuracy:{' '}
                      <span className="font-medium text-foreground">{Math.round(acc)}%</span>
                    </p>
                  )}
                </button>
                <div className="flex items-center gap-2 mt-3 pt-3 border-t">
                  <Button
                    size="sm"
                    className="h-9 gap-1.5 flex-1"
                    onClick={() =>
                      startPractice({
                        questionIds: ids,
                        title: `${subject} · ${grade} · ${u.unit}`,
                        shuffle: false,
                        timeLimitMin: null,
                        source: 'unit',
                      })
                    }
                    disabled={ids.length === 0}
                  >
                    <Play className="size-4" />
                    Start Practice
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9"
                    onClick={() => setBrowse(subject, grade, u.unit)}
                    aria-label={`Browse questions in ${u.unit}`}
                  >
                    Browse
                  </Button>
                </div>
              </Card>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}

// ===== Level 4: Questions =====
type ChipFilter = 'easy' | 'medium' | 'hard' | 'correct' | 'incorrect' | 'new' | 'bookmarked'

function QuestionsLevel({
  subject,
  grade,
  unit,
}: {
  subject: string
  grade: string
  unit: string
}) {
  const questions = useAppStore((s) => s.questions)
  const attempts = useAppStore((s) => s.attempts)
  const bookmarks = useAppStore((s) => s.bookmarks)
  const startPractice = useAppStore((s) => s.startPractice)
  const agg = useAttemptsAggregation(attempts)

  const [activeFilters, setActiveFilters] = React.useState<Set<ChipFilter>>(new Set())
  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(0)
  const [selectedQ, setSelectedQ] = React.useState<Question | null>(null)

  // All questions in this unit
  const unitQuestions = React.useMemo(() => {
    return questions.filter(
      (q) => q.subject === subject && q.grade === grade && q.unit === unit
    )
  }, [questions, subject, grade, unit])

  // Counts per filter
  const filterCounts = React.useMemo(() => {
    const counts = {
      easy: 0,
      medium: 0,
      hard: 0,
      correct: 0,
      incorrect: 0,
      new: 0,
      bookmarked: 0,
    }
    for (const q of unitQuestions) {
      if (q.difficulty_level === 'easy') counts.easy++
      else if (q.difficulty_level === 'medium') counts.medium++
      else if (q.difficulty_level === 'hard') counts.hard++
      const status = agg.byQuestion.get(q.question_id) ?? 'new'
      if (status === 'correct') counts.correct++
      else if (status === 'incorrect') counts.incorrect++
      else counts.new++
      if (bookmarks.has(q.question_id)) counts.bookmarked++
    }
    return counts
  }, [unitQuestions, agg, bookmarks])

  // Filtered list
  const filtered = React.useMemo(() => {
    const searchLower = search.trim().toLowerCase()
    const difficultyFilters = new Set(
      (['easy', 'medium', 'hard'] as const).filter((d) => activeFilters.has(d))
    )
    const statusFilters = new Set(
      (['correct', 'incorrect', 'new'] as const).filter((s) => activeFilters.has(s))
    )
    const bookmarkFilter = activeFilters.has('bookmarked')

    return unitQuestions.filter((q) => {
      if (searchLower) {
        const inId = q.question_id.toLowerCase().includes(searchLower)
        const inText = q.question.toLowerCase().includes(searchLower)
        if (!inId && !inText) return false
      }
      if (difficultyFilters.size > 0 && !difficultyFilters.has(q.difficulty_level)) return false
      if (statusFilters.size > 0) {
        const status = agg.byQuestion.get(q.question_id) ?? 'new'
        if (!statusFilters.has(status)) return false
      }
      if (bookmarkFilter && !bookmarks.has(q.question_id)) return false
      return true
    })
  }, [unitQuestions, search, activeFilters, agg, bookmarks])

  // Reset page when filters change
  React.useEffect(() => {
    setPage(0)
  }, [activeFilters, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages - 1)
  const paginated = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE)

  const toggleFilter = (f: ChipFilter) => {
    setActiveFilters((prev) => {
      const next = new Set(prev)
      if (next.has(f)) next.delete(f)
      else next.add(f)
      return next
    })
  }

  const clearFilters = () => {
    setActiveFilters(new Set())
    setSearch('')
  }

  const hasActiveFilters = activeFilters.size > 0 || search.trim().length > 0

  const startAllPractice = () => {
    const ids =
      filtered.length > 0
        ? filtered.map((q) => q.question_id)
        : unitQuestions.map((q) => q.question_id)
    startPractice({
      questionIds: ids,
      title: `${subject} · ${grade} · ${unit}`,
      shuffle: false,
      timeLimitMin: null,
      source: 'unit',
    })
  }

  const chips: { key: ChipFilter; label: string; count: number }[] = [
    { key: 'easy', label: 'Easy', count: filterCounts.easy },
    { key: 'medium', label: 'Medium', count: filterCounts.medium },
    { key: 'hard', label: 'Hard', count: filterCounts.hard },
    { key: 'correct', label: 'Correct', count: filterCounts.correct },
    { key: 'incorrect', label: 'Incorrect', count: filterCounts.incorrect },
    { key: 'new', label: 'New', count: filterCounts.new },
    { key: 'bookmarked', label: 'Bookmarked', count: filterCounts.bookmarked },
  ]

  return (
    <div className="space-y-5">
      <BrowseHeader subject={subject} grade={grade} unit={unit} />

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight line-clamp-1">{unit}</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {subject} · Grade {grade.replace(/^Grade\s*/i, '')} · {unitQuestions.length} question
            {unitQuestions.length !== 1 ? 's' : ''}
          </p>
        </div>
        {unitQuestions.length > 0 && (
          <Button onClick={startAllPractice} className="h-11 gap-2 shrink-0">
            <Play className="size-4" />
            {hasActiveFilters
              ? `Practice ${filtered.length}`
              : `Practice All (${unitQuestions.length})`}
          </Button>
        )}
      </div>

      {unitQuestions.length === 0 ? (
        <EmptyState
          icon={<FileQuestion className="size-10" />}
          title="This unit is empty"
          description="There are no questions in this unit yet."
        />
      ) : (
        <>
          {/* Search + filters */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by question ID or text..."
                className="pl-9 h-11"
                aria-label="Search questions"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1 -mx-1 px-1">
              <Chip active={!hasActiveFilters} onClick={clearFilters}>
                All
              </Chip>
              {chips.map((c) => (
                <Chip
                  key={c.key}
                  active={activeFilters.has(c.key)}
                  onClick={() => toggleFilter(c.key)}
                  count={c.count}
                >
                  {c.label}
                </Chip>
              ))}
            </div>
          </div>

          {/* Question list */}
          {filtered.length === 0 ? (
            <EmptyState
              icon={<Search className="size-10" />}
              title="No questions match your filters"
              description="Try adjusting your search or clearing filters."
              action={
                <Button variant="outline" onClick={clearFilters} className="h-11">
                  Clear Filters
                </Button>
              }
            />
          ) : (
            <>
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>
                  Showing{' '}
                  <span className="font-medium text-foreground tabular-nums">
                    {safePage * PAGE_SIZE + 1}
                  </span>
                  –
                  <span className="font-medium text-foreground tabular-nums">
                    {Math.min((safePage + 1) * PAGE_SIZE, filtered.length)}
                  </span>{' '}
                  of{' '}
                  <span className="font-medium text-foreground tabular-nums">
                    {filtered.length}
                  </span>
                </span>
              </div>

              <Card className="divide-y overflow-hidden p-0">
                {paginated.map((q) => {
                  const status = agg.byQuestion.get(q.question_id) ?? 'new'
                  const isBookmarked = bookmarks.has(q.question_id)
                  return (
                    <QuestionRow
                      key={q.question_id}
                      question={q}
                      status={status}
                      bookmarked={isBookmarked}
                      onClick={() => setSelectedQ(q)}
                    />
                  )
                })}
              </Card>

              {/* Pagination */}
              {totalPages > 1 && (
                <Pagination page={safePage} totalPages={totalPages} onPageChange={setPage} />
              )}
            </>
          )}
        </>
      )}

      {/* Question detail dialog */}
      <QuestionDetailDialog
        question={selectedQ}
        onClose={() => setSelectedQ(null)}
        onPractice={(q) => {
          setSelectedQ(null)
          startPractice({
            questionIds: [q.question_id],
            title: `Single question · ${q.question_id}`,
            shuffle: false,
            timeLimitMin: null,
            source: 'custom',
          })
        }}
      />
    </div>
  )
}

// ===== Question row =====
function QuestionRow({
  question,
  status,
  bookmarked,
  onClick,
}: {
  question: Question
  status: QStatus
  bookmarked: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="w-full text-left flex items-start gap-3 p-4 hover:bg-accent/50 transition-colors min-h-[44px] group"
    >
      <div className="flex flex-col items-center gap-1 shrink-0 mt-0.5">
        <StatusIcon status={status} />
        {bookmarked && <Star className="size-4 text-warning fill-warning" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <code className="text-xs text-muted-foreground font-mono">{question.question_id}</code>
          <DifficultyBadge difficulty={question.difficulty_level} />
        </div>
        <p className="text-sm line-clamp-1 text-foreground/90 group-hover:text-foreground">
          <MathText>{question.question}</MathText>
        </p>
      </div>
      <ChevronRight className="size-4 text-muted-foreground shrink-0 mt-1 opacity-0 group-hover:opacity-100 transition-opacity" />
    </button>
  )
}

function StatusIcon({ status }: { status: QStatus }) {
  if (status === 'correct') return <CheckCircle2 className="size-4 text-success" />
  if (status === 'incorrect') return <XCircle className="size-4 text-destructive" />
  return <Circle className="size-4 text-muted-foreground" />
}

function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  const cls = {
    easy: 'bg-success/15 text-success',
    medium: 'bg-warning/20 text-warning',
    hard: 'bg-destructive/15 text-destructive',
  }[difficulty]
  return <Badge className={cn('border-transparent capitalize', cls)}>{difficulty}</Badge>
}

// ===== Chip =====
function Chip({
  active,
  onClick,
  children,
  count,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
  count?: number
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-sm font-medium transition-all whitespace-nowrap border shrink-0',
        active
          ? 'bg-primary text-primary-foreground border-primary shadow-sm'
          : 'bg-card text-muted-foreground border-border hover:bg-accent hover:text-accent-foreground'
      )}
    >
      {children}
      {count !== undefined && (
        <span
          className={cn('text-xs tabular-nums', active ? 'opacity-80' : 'opacity-60')}
        >
          {count}
        </span>
      )}
    </button>
  )
}

// ===== Pagination =====
function Pagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number
  totalPages: number
  onPageChange: (p: number) => void
}) {
  const pages: (number | 'ellipsis')[] = []
  if (totalPages <= 7) {
    for (let i = 0; i < totalPages; i++) pages.push(i)
  } else {
    pages.push(0)
    if (page > 2) pages.push('ellipsis')
    for (let i = Math.max(1, page - 1); i <= Math.min(totalPages - 2, page + 1); i++)
      pages.push(i)
    if (page < totalPages - 3) pages.push('ellipsis')
    pages.push(totalPages - 1)
  }

  return (
    <div className="flex items-center justify-center gap-1 flex-wrap">
      <Button
        variant="outline"
        size="icon"
        className="size-11"
        onClick={() => onPageChange(Math.max(0, page - 1))}
        disabled={page === 0}
        aria-label="Previous page"
      >
        <ChevronLeft className="size-5" />
      </Button>
      {pages.map((p, i) =>
        p === 'ellipsis' ? (
          <span
            key={`e-${i}`}
            className="size-11 flex items-center justify-center text-muted-foreground"
          >
            …
          </span>
        ) : (
          <Button
            key={p}
            variant={p === page ? 'default' : 'outline'}
            size="icon"
            className="size-11 tabular-nums"
            onClick={() => onPageChange(p)}
            aria-label={`Page ${p + 1}`}
            aria-current={p === page ? 'page' : undefined}
          >
            {p + 1}
          </Button>
        )
      )}
      <Button
        variant="outline"
        size="icon"
        className="size-11"
        onClick={() => onPageChange(Math.min(totalPages - 1, page + 1))}
        disabled={page === totalPages - 1}
        aria-label="Next page"
      >
        <ChevronRight className="size-5" />
      </Button>
    </div>
  )
}

// ===== Empty state =====
function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode
  title: string
  description: string
  action?: React.ReactNode
}) {
  return (
    <Card className="p-10 text-center">
      <div className="inline-flex items-center justify-center size-16 rounded-2xl bg-muted mb-4 text-muted-foreground">
        {icon}
      </div>
      <h3 className="font-semibold text-lg mb-1">{title}</h3>
      <p className="text-sm text-muted-foreground max-w-sm mx-auto mb-4">{description}</p>
      {action}
    </Card>
  )
}

// ===== Question detail dialog =====
function QuestionDetailDialog({
  question,
  onClose,
  onPractice,
}: {
  question: Question | null
  onClose: () => void
  onPractice: (q: Question) => void
}) {
  return (
    <Dialog
      open={!!question}
      onOpenChange={(o) => {
        if (!o) onClose()
      }}
    >
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto scrollbar-thin">
        {question && (
          <>
            <DialogHeader>
              <DialogTitle className="font-mono text-sm tracking-tight">
                {question.question_id}
              </DialogTitle>
              <DialogDescription>
                {question.subject} · Grade {question.grade} · {question.unit}
              </DialogDescription>
            </DialogHeader>

            <div className="flex items-center gap-2 flex-wrap">
              <DifficultyBadge difficulty={question.difficulty_level} />
              <Badge variant="outline" className="capitalize">
                Type {question.mcq_type}
              </Badge>
              {question.bloom_level && (
                <Badge variant="secondary" className="capitalize">
                  {question.bloom_level}
                </Badge>
              )}
              <Badge variant="outline">{question.section}</Badge>
            </div>

            <div className="space-y-4">
              <div>
                <h4 className="text-xs uppercase tracking-wide text-muted-foreground font-semibold mb-2">
                  Question
                </h4>
                <div className="text-base leading-relaxed">
                  <MathText>{question.question}</MathText>
                </div>
              </div>

              <div>
                <h4 className="text-xs uppercase tracking-wide text-muted-foreground font-semibold mb-2">
                  Options
                </h4>
                <div className="space-y-2">
                  {Object.entries(question.options).map(([key, val]) => {
                    const isCorrect = key === question.correct_answer
                    return (
                      <div
                        key={key}
                        className={cn(
                          'flex items-start gap-3 p-3 rounded-lg border text-sm',
                          isCorrect ? 'border-success bg-success/5' : 'border-border'
                        )}
                      >
                        <span
                          className={cn(
                            'size-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0',
                            isCorrect
                              ? 'bg-success text-success-foreground'
                              : 'bg-muted text-muted-foreground'
                          )}
                        >
                          {key}
                        </span>
                        <div className="flex-1 min-w-0">
                          <MathText>{val}</MathText>
                        </div>
                        {isCorrect && (
                          <CheckCircle2 className="size-4 text-success shrink-0 mt-0.5" />
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {question.hint && (
                <div>
                  <h4 className="text-xs uppercase tracking-wide text-muted-foreground font-semibold mb-2">
                    Hint
                  </h4>
                  <p className="text-sm text-muted-foreground italic">
                    <MathText>{question.hint}</MathText>
                  </p>
                </div>
              )}

              {question.subsection && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  <Meta label="Subsection" value={question.subsection} />
                  {question.sub_subsection && (
                    <Meta label="Sub-subsection" value={question.sub_subsection} />
                  )}
                  {question.structural_anchor && (
                    <Meta label="Anchor" value={question.structural_anchor} />
                  )}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={onClose} className="h-11">
                Close
              </Button>
              <Button onClick={() => onPractice(question)} className="h-11 gap-2">
                <Play className="size-4" />
                Practice this question
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-2 rounded-md bg-muted/50">
      <div className="text-muted-foreground mb-0.5">{label}</div>
      <div className="font-medium truncate">{value}</div>
    </div>
  )
}
