'use client'

import * as React from 'react'
import { useAppStore } from '@/lib/store'
import type { ExamSession, McqType, BloomLevel } from '@/lib/types'
import { MCQ_TYPES } from '@/lib/types'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RTooltip,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend,
  AreaChart,
  Area,
  LabelList,
} from 'recharts'
import {
  BarChart3,
  Target,
  Flame,
  Clock,
  TrendingUp,
  TrendingDown,
  CalendarDays,
  BookOpen,
  Award,
  AlertTriangle,
  ArrowRight,
  Activity,
  Layers,
  Sparkles,
  Timer,
  Trophy,
  ChevronRight,
  BarChart2,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// ===== Constants =====

const DAY_MS = 86_400_000

const COLORS = {
  emerald: '#10B981',
  teal: '#14B8A6',
  amber: '#F59E0B',
  rose: '#F43F5E',
  slate: '#64748B',
  lightEmerald: '#A7F3D0',
}

const SUBJECT_COLOR: Record<string, string> = {
  Biology: COLORS.emerald,
  Chemistry: COLORS.teal,
  Math: COLORS.amber,
  Physics: COLORS.rose,
}

const BLOOM_ORDER: BloomLevel[] = ['Remember', 'Understand', 'Apply', 'Analyse', 'Evaluate', 'Create']

const BLOOM_EXPLANATIONS: Record<BloomLevel, string> = {
  Remember: 'Recalling facts and basic concepts',
  Understand: 'Explaining ideas or concepts',
  Apply: 'Using information in new situations',
  Analyse: 'Drawing connections among ideas',
  Evaluate: 'Justifying a stand or decision',
  Create: 'Producing new or original work',
}

const SUBJECTS_4 = ['Biology', 'Chemistry', 'Math', 'Physics']

// ===== Helpers =====

function startOfDay(ts: number): number {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function formatStudyTime(ms: number): string {
  if (!ms || ms < 0) return '0m'
  const totalMin = Math.floor(ms / 60_000)
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  if (h === 0) return `${m}m`
  return `${h}h ${m}m`
}

function formatDuration(ms: number): string {
  if (!ms || ms < 0) return '—'
  const totalMin = Math.round(ms / 60_000)
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  if (h === 0) return `${m}m`
  return `${h}h ${m}m`
}

function formatDateShort(ts: number): string {
  const d = new Date(ts)
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function formatDateFull(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function formatDateTime(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function dateKey(ts: number): string {
  const d = new Date(ts)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function heatColor(count: number): string {
  if (count === 0) return 'bg-muted'
  if (count <= 2) return 'bg-primary/30'
  if (count <= 5) return 'bg-primary/60'
  return 'bg-primary'
}

function accuracyColor(acc: number): string {
  if (acc >= 80) return 'text-success'
  if (acc >= 60) return 'text-warning'
  return 'text-destructive'
}

function accuracyHex(acc: number): string {
  if (acc >= 80) return COLORS.emerald
  if (acc >= 60) return COLORS.amber
  return COLORS.rose
}

function round(n: number, digits = 0): number {
  const f = Math.pow(10, digits)
  return Math.round(n * f) / f
}

// ===== Computed stats =====

interface DailyAccuracyPoint {
  date: number
  dateLabel: string
  accuracy: number | null
  count: number
}

interface SubjectRadarPoint {
  subject: string
  accuracy: number
  attempts: number
}

interface DifficultyDonutPoint {
  name: string
  value: number
  color: string
}

interface UnitStat {
  key: string
  subject: string
  grade: string
  unit: string
  label: string
  accuracy: number
  attempts: number
  correct: number
  questionIds: string[]
}

interface HeatWeek {
  days: { ts: number; count: number; isFuture: boolean; isToday: boolean; date: Date }[]
  firstDay: Date
}

interface BloomStat {
  level: BloomLevel
  accuracy: number
  attempts: number
}

interface McqStat {
  type: McqType
  label: string
  accuracy: number
  attempts: number
  color: string
}

interface ComputedAnalytics {
  totalUniqueQuestions: number
  totalAttempts: number
  correctAttempts: number
  overallAccuracy: number
  currentStreak: number
  totalStudyTimeMs: number
  dailyAccuracy: DailyAccuracyPoint[]
  daysWithAttempts: number
  bestDay: DailyAccuracyPoint | null
  worstDay: DailyAccuracyPoint | null
  avgDailyAccuracy: number
  subjectRadar: SubjectRadarPoint[]
  difficultyDonut: DifficultyDonutPoint[]
  totalWrong: number
  weakestUnits: UnitStat[]
  strongestUnits: UnitStat[]
  heatWeeks: HeatWeek[]
  bloomStats: BloomStat[]
  mcqStats: McqStat[]
  recentSessions: ExamSession[]
}

// ===== Sub-components =====

interface StatCardProps {
  icon: React.ReactNode
  label: string
  value: string
  sublabel?: string
  tint?: 'primary' | 'amber' | 'rose' | 'teal' | 'slate'
}

const STAT_TINT: Record<NonNullable<StatCardProps['tint']>, string> = {
  primary: 'bg-primary/10 text-primary',
  amber: 'bg-warning/10 text-warning',
  rose: 'bg-destructive/10 text-destructive',
  teal: 'bg-secondary/10 text-secondary',
  slate: 'bg-muted text-muted-foreground',
}

function StatCard({ icon, label, value, sublabel, tint = 'primary' }: StatCardProps) {
  return (
    <Card className="card-hover overflow-hidden">
      <CardContent className="flex items-start gap-3 p-4 sm:p-5">
        <div className={cn('flex size-11 shrink-0 items-center justify-center rounded-lg', STAT_TINT[tint])} aria-hidden>
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
          <div className="mt-1 truncate text-2xl font-bold tabular-nums sm:text-3xl">{value}</div>
          {sublabel ? <div className="mt-0.5 truncate text-xs text-muted-foreground">{sublabel}</div> : null}
        </div>
      </CardContent>
    </Card>
  )
}

interface SectionCardProps {
  title: string
  description?: string
  icon?: React.ReactNode
  action?: React.ReactNode
  className?: string
  children: React.ReactNode
}

function SectionCard({ title, description, icon, action, className, children }: SectionCardProps) {
  return (
    <Card className={cn('card-hover', className)}>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {icon ? (
              <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary" aria-hidden>
                {icon}
              </div>
            ) : null}
            <div className="min-w-0">
              <CardTitle className="truncate text-base sm:text-lg">{title}</CardTitle>
              {description ? <CardDescription className="truncate">{description}</CardDescription> : null}
            </div>
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      </CardHeader>
      <CardContent className="pt-2">{children}</CardContent>
    </Card>
  )
}

// ===== Recharts Tooltip custom content =====

interface TrendTooltipProps {
  active?: boolean
  payload?: Array<{ payload: DailyAccuracyPoint }>
}

function TrendTooltip({ active, payload }: TrendTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const p = payload[0].payload
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
      <div className="font-medium text-popover-foreground">{formatDateFull(p.date)}</div>
      <div className="mt-1 text-muted-foreground">
        {p.count === 0 ? 'No attempts' : `${p.count} attempt${p.count === 1 ? '' : 's'}`}
      </div>
      {p.accuracy !== null ? (
        <div className="mt-0.5 font-medium" style={{ color: accuracyHex(p.accuracy) }}>
          {p.accuracy}% accuracy
        </div>
      ) : null}
    </div>
  )
}

interface GenericTooltipProps {
  active?: boolean
  payload?: Array<{ name?: string; value?: number; payload?: Record<string, unknown>; color?: string }>
  label?: string | number
  unit?: string
}

function GenericTooltip({ active, payload, unit = '' }: GenericTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2 text-popover-foreground">
          <span className="size-2 rounded-full" style={{ background: p.color }} aria-hidden />
          <span className="text-muted-foreground">{p.name}:</span>
          <span className="font-medium tabular-nums">
            {typeof p.value === 'number' ? p.value : p.value}
            {unit}
          </span>
        </div>
      ))}
    </div>
  )
}

// ===== Main component =====

export function AnalyticsView() {
  const attempts = useAppStore((s) => s.attempts)
  const examSessions = useAppStore((s) => s.examSessions)
  const questions = useAppStore((s) => s.questions)
  const setView = useAppStore((s) => s.setView)
  const startPractice = useAppStore((s) => s.startPractice)

  const analytics = React.useMemo<ComputedAnalytics>(() => {
    const totalAttempts = attempts.length
    const uniqueIds = new Set<string>()
    let correctAttempts = 0
    let totalStudyTimeMs = 0
    for (const a of attempts) {
      uniqueIds.add(a.questionId)
      if (a.correct) correctAttempts++
      totalStudyTimeMs += a.timeSpentMs || 0
    }
    const totalUniqueQuestions = uniqueIds.size
    const overallAccuracy = totalAttempts > 0 ? (correctAttempts / totalAttempts) * 100 : 0

    // Per-day accuracy + counts (last 30 days)
    const todayStart = startOfDay(Date.now())
    const dayBuckets = new Map<number, { correct: number; total: number }>()
    for (const a of attempts) {
      const day = startOfDay(a.timestamp)
      const b = dayBuckets.get(day) || { correct: 0, total: 0 }
      b.total++
      if (a.correct) b.correct++
      dayBuckets.set(day, b)
    }

    const dailyAccuracy: DailyAccuracyPoint[] = []
    for (let i = 29; i >= 0; i--) {
      const dayStart = todayStart - i * DAY_MS
      const b = dayBuckets.get(dayStart)
      dailyAccuracy.push({
        date: dayStart,
        dateLabel: formatDateShort(dayStart),
        accuracy: b ? round((b.correct / b.total) * 100) : null,
        count: b ? b.total : 0,
      })
    }

    const daysWithAttempts = dailyAccuracy.filter((d) => d.count > 0)
    let bestDay: DailyAccuracyPoint | null = null
    let worstDay: DailyAccuracyPoint | null = null
    for (const d of daysWithAttempts) {
      if (!bestDay || (d.accuracy ?? 0) > (bestDay.accuracy ?? 0)) bestDay = d
      if (!worstDay || (d.accuracy ?? 0) < (worstDay.accuracy ?? 0)) worstDay = d
    }
    const avgDailyAccuracy =
      daysWithAttempts.length > 0
        ? round(daysWithAttempts.reduce((s, d) => s + (d.accuracy ?? 0), 0) / daysWithAttempts.length)
        : 0

    // Streak (consecutive days with attempts, today optional)
    let currentStreak = 0
    let cursor = todayStart
    if (!dayBuckets.has(todayStart)) cursor = todayStart - DAY_MS
    while (dayBuckets.has(cursor)) {
      currentStreak++
      cursor -= DAY_MS
    }

    // Subject radar (4 axes)
    const subjectMap = new Map<string, { correct: number; total: number }>()
    for (const s of SUBJECTS_4) subjectMap.set(s, { correct: 0, total: 0 })
    for (const a of attempts) {
      const sm = subjectMap.get(a.subject)
      if (!sm) continue
      sm.total++
      if (a.correct) sm.correct++
    }
    const subjectRadar: SubjectRadarPoint[] = SUBJECTS_4.map((subject) => {
      const sm = subjectMap.get(subject)!
      return {
        subject,
        accuracy: sm.total > 0 ? round((sm.correct / sm.total) * 100) : 0,
        attempts: sm.total,
      }
    })

    // Difficulty donut (wrong answers only)
    const wrongByDifficulty = { easy: 0, medium: 0, hard: 0 }
    for (const a of attempts) {
      if (!a.correct) {
        if (a.difficulty === 'easy') wrongByDifficulty.easy++
        else if (a.difficulty === 'medium') wrongByDifficulty.medium++
        else if (a.difficulty === 'hard') wrongByDifficulty.hard++
      }
    }
    const difficultyDonut: DifficultyDonutPoint[] = [
      { name: 'Easy', value: wrongByDifficulty.easy, color: COLORS.emerald },
      { name: 'Medium', value: wrongByDifficulty.medium, color: COLORS.amber },
      { name: 'Hard', value: wrongByDifficulty.hard, color: COLORS.rose },
    ]
    const totalWrong = wrongByDifficulty.easy + wrongByDifficulty.medium + wrongByDifficulty.hard

    // Unit stats (group by subject+grade+unit)
    const unitMap = new Map<string, { subject: string; grade: string; unit: string; correct: number; total: number; ids: Set<string> }>()
    for (const a of attempts) {
      const key = `${a.subject}__${a.grade}__${a.unit}`
      let u = unitMap.get(key)
      if (!u) {
        u = { subject: a.subject, grade: a.grade, unit: a.unit, correct: 0, total: 0, ids: new Set() }
        unitMap.set(key, u)
      }
      u.total++
      if (a.correct) u.correct++
      u.ids.add(a.questionId)
    }

    const unitStats: UnitStat[] = Array.from(unitMap.entries()).map(([key, u]) => ({
      key,
      subject: u.subject,
      grade: u.grade,
      unit: u.unit,
      label: `${u.subject} · ${u.grade} · ${u.unit}`,
      accuracy: round((u.correct / u.total) * 100),
      attempts: u.total,
      correct: u.correct,
      questionIds: Array.from(u.ids),
    }))

    const qualified = unitStats.filter((u) => u.attempts >= 5)
    const weakestUnits = [...qualified].sort((a, b) => a.accuracy - b.accuracy).slice(0, 5)
    const strongestUnits = [...qualified].sort((a, b) => b.accuracy - a.accuracy).slice(0, 3)

    // Heat map - 12 weeks, GitHub style (weeks as columns, days as rows)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const todayTs = today.getTime()
    const todayDay = today.getDay() // 0=Sun
    const lastSundayTs = todayTs - todayDay * DAY_MS
    const numWeeks = 12
    const firstSundayTs = lastSundayTs - (numWeeks - 1) * 7 * DAY_MS

    const heatWeeks: HeatWeek[] = []
    for (let w = 0; w < numWeeks; w++) {
      const days: HeatWeek['days'] = []
      for (let d = 0; d < 7; d++) {
        const ts = firstSundayTs + (w * 7 + d) * DAY_MS
        const date = new Date(ts)
        const isFuture = ts > todayTs
        const isToday = ts === todayTs
        const count = isFuture ? 0 : dayBuckets.has(ts) ? dayBuckets.get(ts)!.total : 0
        days.push({ ts, count, isFuture, isToday, date })
      }
      heatWeeks.push({ days, firstDay: days[0].date })
    }

    // Bloom level stats
    const bloomMap = new Map<BloomLevel, { correct: number; total: number }>()
    for (const level of BLOOM_ORDER) bloomMap.set(level, { correct: 0, total: 0 })
    for (const a of attempts) {
      if (!a.bloomLevel) continue
      const b = bloomMap.get(a.bloomLevel)
      if (!b) continue
      b.total++
      if (a.correct) b.correct++
    }
    const bloomStats: BloomStat[] = BLOOM_ORDER.map((level) => {
      const b = bloomMap.get(level)!
      return {
        level,
        accuracy: b.total > 0 ? round((b.correct / b.total) * 100) : 0,
        attempts: b.total,
      }
    })

    // MCQ type stats
    const mcqMap = new Map<McqType, { correct: number; total: number }>()
    for (const a of attempts) {
      let m = mcqMap.get(a.mcqType)
      if (!m) {
        m = { correct: 0, total: 0 }
        mcqMap.set(a.mcqType, m)
      }
      m.total++
      if (a.correct) m.correct++
    }
    const mcqStats: McqStat[] = Array.from(mcqMap.entries())
      .map(([type, m]) => {
        const acc = m.total > 0 ? round((m.correct / m.total) * 100) : 0
        return {
          type,
          label: `${type} — ${MCQ_TYPES[type].format}`,
          accuracy: acc,
          attempts: m.total,
          color: accuracyHex(acc),
        }
      })
      .filter((m) => m.attempts > 0)
      .sort((a, b) => b.attempts - a.attempts)

    // Recent exam sessions (last 10)
    const recentSessions = [...examSessions]
      .sort((a, b) => (b.completedAt || b.startedAt) - (a.completedAt || a.startedAt))
      .slice(0, 10)

    return {
      totalUniqueQuestions,
      totalAttempts,
      correctAttempts,
      overallAccuracy: round(overallAccuracy),
      currentStreak,
      totalStudyTimeMs,
      dailyAccuracy,
      daysWithAttempts: daysWithAttempts.length,
      bestDay,
      worstDay,
      avgDailyAccuracy,
      subjectRadar,
      difficultyDonut,
      totalWrong,
      weakestUnits,
      strongestUnits,
      heatWeeks,
      bloomStats,
      mcqStats,
      recentSessions,
    }
  }, [attempts, examSessions])

  // ===== Handlers =====

  const handleBrowseCta = React.useCallback(() => setView('browse'), [setView])

  const handleUnitClick = React.useCallback(
    (unit: UnitStat) => {
      const ids = questions
        .filter((q) => q.subject === unit.subject && q.grade === unit.grade && q.unit === unit.unit)
        .map((q) => q.question_id)
      if (ids.length === 0) {
        setView('revision')
        return
      }
      startPractice({
        questionIds: ids,
        title: unit.label,
        shuffle: false,
        timeLimitMin: null,
        source: 'unit',
      })
    },
    [questions, setView, startPractice],
  )

  const handleUnitReview = React.useCallback(() => setView('revision'), [setView])

  const handleSessionClick = React.useCallback(
    (session: ExamSession) => setView('exam-results', { session }),
    [setView],
  )

  // ===== Empty state =====

  if (analytics.totalAttempts === 0) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center justify-center px-4 py-16 text-center sm:py-24">
        <div className="flex size-20 items-center justify-center rounded-2xl bg-primary/10 text-primary" aria-hidden>
          <BarChart3 className="size-10" />
        </div>
        <h1 className="mt-6 text-2xl font-bold sm:text-3xl">Analytics Dashboard</h1>
        <p className="mt-2 max-w-md text-muted-foreground">
          Start practicing to see your analytics. Your accuracy trends, strengths, weaknesses, and study activity will
          appear here.
        </p>
        <Button size="lg" className="mt-8 h-12 px-6 text-base" onClick={handleBrowseCta}>
          <BookOpen className="size-4" />
          Browse Questions
        </Button>
      </div>
    )
  }

  // ===== Render =====

  const radarData = analytics.subjectRadar.map((s) => ({ subject: s.subject, accuracy: s.accuracy }))
  const donutData = analytics.difficultyDonut.filter((d) => d.value > 0)
  const hasWrongData = analytics.totalWrong > 0
  const hasSessions = analytics.recentSessions.length > 0

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      {/* ===== Header ===== */}
      <header className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
            <BarChart3 className="size-7 text-primary" aria-hidden />
            Analytics Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground sm:text-base">
            Track your progress, spot weak areas, and celebrate your strengths.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2">
            <Clock className="size-4 text-primary" aria-hidden />
            <div className="text-xs">
              <div className="font-medium text-foreground">{formatStudyTime(analytics.totalStudyTimeMs)}</div>
              <div className="text-muted-foreground">study time</div>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2">
            <Activity className="size-4 text-primary" aria-hidden />
            <div className="text-xs">
              <div className="font-medium tabular-nums text-foreground">{analytics.totalAttempts}</div>
              <div className="text-muted-foreground">attempts</div>
            </div>
          </div>
        </div>
      </header>

      <div className="space-y-4 sm:space-y-6">
        {/* ===== Top stats row ===== */}
        <section aria-label="Key stats" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard
            icon={<Target className="size-5" />}
            label="Questions Tried"
            value={String(analytics.totalUniqueQuestions)}
            sublabel="unique questions"
            tint="primary"
          />
          <StatCard
            icon={<TrendingUp className="size-5" />}
            label="Overall Accuracy"
            value={`${analytics.overallAccuracy}%`}
            sublabel={`${analytics.correctAttempts} / ${analytics.totalAttempts} correct`}
            tint={analytics.overallAccuracy >= 60 ? 'primary' : 'rose'}
          />
          <StatCard
            icon={<Flame className="size-5" />}
            label="Current Streak"
            value={`${analytics.currentStreak}d`}
            sublabel={analytics.currentStreak > 0 ? 'keep it up!' : 'practice today'}
            tint="amber"
          />
          <StatCard
            icon={<Clock className="size-5" />}
            label="Total Study Time"
            value={formatStudyTime(analytics.totalStudyTimeMs)}
            sublabel="across all attempts"
            tint="teal"
          />
        </section>

        {/* ===== Accuracy Trend over Time ===== */}
        <SectionCard
          title="Accuracy Trend"
          description="Daily accuracy % over the last 30 days"
          icon={<TrendingUp className="size-4" />}
        >
          {analytics.daysWithAttempts < 3 ? (
            <div className="flex h-64 w-full sm:h-80 flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/30 p-6 text-center">
              <TrendingUp className="size-8 text-muted-foreground/40" aria-hidden />
              <p className="text-sm font-medium text-muted-foreground">
                Not enough data yet
              </p>
              <p className="text-xs text-muted-foreground/70 max-w-xs">
                Answer at least 3 questions on different days to see your accuracy trend over time.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full sm:h-80">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.dailyAccuracy} margin={{ top: 10, right: 10, bottom: 0, left: -16 }}>
                  <defs>
                    <linearGradient id="accGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={COLORS.emerald} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={COLORS.emerald} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="dateLabel"
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--border)' }}
                    interval={Math.max(0, Math.floor(analytics.dailyAccuracy.length / 8))}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <RTooltip content={<TrendTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="accuracy"
                    stroke={COLORS.emerald}
                    strokeWidth={2}
                    fill="url(#accGradient)"
                    connectNulls={false}
                    dot={{ r: 2.5, fill: COLORS.emerald, strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: COLORS.emerald, stroke: 'var(--background)', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
            <div className="rounded-lg border bg-muted/30 p-3">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <TrendingUp className="size-3.5 text-success" aria-hidden />
                Best day
              </div>
              {analytics.bestDay ? (
                <div className="mt-1 text-lg font-bold tabular-nums text-success">{analytics.bestDay.accuracy}%</div>
              ) : (
                <div className="mt-1 text-lg font-bold text-muted-foreground">—</div>
              )}
              <div className="text-[11px] text-muted-foreground">
                {analytics.bestDay ? analytics.bestDay.dateLabel : 'no data'}
              </div>
            </div>
            <div className="rounded-lg border bg-muted/30 p-3">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <TrendingDown className="size-3.5 text-destructive" aria-hidden />
                Worst day
              </div>
              {analytics.worstDay ? (
                <div className="mt-1 text-lg font-bold tabular-nums text-destructive">{analytics.worstDay.accuracy}%</div>
              ) : (
                <div className="mt-1 text-lg font-bold text-muted-foreground">—</div>
              )}
              <div className="text-[11px] text-muted-foreground">
                {analytics.worstDay ? analytics.worstDay.dateLabel : 'no data'}
              </div>
            </div>
            <div className="rounded-lg border bg-muted/30 p-3">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Activity className="size-3.5 text-primary" aria-hidden />
                Average
              </div>
              <div className="mt-1 text-lg font-bold tabular-nums text-primary">{analytics.avgDailyAccuracy}%</div>
              <div className="text-[11px] text-muted-foreground">across active days</div>
            </div>
          </div>
        </SectionCard>

        {/* ===== Subject Radar + Difficulty Donut ===== */}
        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
          <SectionCard
            title="Subject Performance"
            description="Accuracy % by subject"
            icon={<Target className="size-4" />}
          >
            <div className="h-72 w-full sm:h-80">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData} outerRadius="70%">
                  <PolarGrid stroke="var(--border)" />
                  <PolarAngleAxis dataKey="subject" tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} />
                  <PolarRadiusAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }}
                    tickFormatter={(v) => `${v}%`}
                    axisLine={false}
                  />
                  <RTooltip content={<GenericTooltip unit="%" />} />
                  <Radar
                    name="Accuracy"
                    dataKey="accuracy"
                    stroke={COLORS.emerald}
                    fill={COLORS.emerald}
                    fillOpacity={0.4}
                    strokeWidth={2}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {analytics.subjectRadar.map((s) => (
                <div key={s.subject} className="rounded-md border bg-muted/30 px-2.5 py-1.5 text-center">
                  <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                    <span className="size-2 rounded-full" style={{ background: SUBJECT_COLOR[s.subject] || COLORS.emerald }} aria-hidden />
                    {s.subject}
                  </div>
                  <div className={cn('mt-0.5 text-sm font-bold tabular-nums', accuracyColor(s.accuracy))}>
                    {s.attempts > 0 ? `${s.accuracy}%` : '—'}
                  </div>
                  <div className="text-[10px] text-muted-foreground">{s.attempts} attempts</div>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title="Wrong Answers by Difficulty"
            description="Where are you missing most?"
            icon={<AlertTriangle className="size-4" />}
          >
            {hasWrongData ? (
              <div className="relative h-72 w-full sm:h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius="58%"
                      outerRadius="80%"
                      paddingAngle={2}
                      stroke="var(--background)"
                      strokeWidth={2}
                    >
                      {donutData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <RTooltip content={<GenericTooltip />} />
                    <Legend
                      verticalAlign="bottom"
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{ fontSize: 12 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-10">
                  <div className="text-3xl font-bold tabular-nums">{analytics.totalWrong}</div>
                  <div className="text-xs text-muted-foreground">wrong total</div>
                </div>
              </div>
            ) : (
              <div className="flex h-72 flex-col items-center justify-center text-center sm:h-80">
                <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary" aria-hidden>
                  <Trophy className="size-6" />
                </div>
                <p className="mt-3 text-sm font-medium">No wrong answers yet</p>
                <p className="mt-1 text-xs text-muted-foreground">Excellent work — keep it up!</p>
              </div>
            )}
          </SectionCard>
        </div>

        {/* ===== Strengths & Weaknesses ===== */}
        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
          <SectionCard
            title="Weakest Units"
            description="Top 5 units needing attention (≥5 attempts)"
            icon={<TrendingDown className="size-4" />}
            action={
              <Button variant="ghost" size="sm" className="h-9" onClick={handleUnitReview}>
                Revision
                <ArrowRight className="size-3.5" />
              </Button>
            }
          >
            {analytics.weakestUnits.length === 0 ? (
              <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
                No data yet — answer 5+ questions per unit to see insights.
              </div>
            ) : (
              <ul className="space-y-2.5">
                {analytics.weakestUnits.map((u, i) => (
                  <li key={u.key}>
                    <button
                      type="button"
                      onClick={() => handleUnitClick(u)}
                      className="flex w-full items-center gap-3 rounded-lg border border-transparent p-2 text-left transition-colors hover:border-border hover:bg-accent/40 min-h-[44px]"
                      aria-label={`Practice ${u.label}: ${u.accuracy}% accuracy`}
                    >
                      <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-xs font-bold text-destructive" aria-hidden>
                        {i + 1}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="truncate text-sm font-medium">{u.label}</div>
                          <div className="shrink-0 text-sm font-bold tabular-nums text-destructive">{u.accuracy}%</div>
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-destructive/70"
                              style={{ width: `${u.accuracy}%` }}
                              aria-hidden
                            />
                          </div>
                          <span className="shrink-0 text-[11px] text-muted-foreground">{u.attempts} tries</span>
                          <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                        </div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard
            title="Strongest Units"
            description="Top 3 units where you excel (≥5 attempts)"
            icon={<Trophy className="size-4" />}
          >
            {analytics.strongestUnits.length === 0 ? (
              <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
                No data yet — answer 5+ questions per unit to see insights.
              </div>
            ) : (
              <ul className="space-y-2.5">
                {analytics.strongestUnits.map((u, i) => (
                  <li key={u.key}>
                    <button
                      type="button"
                      onClick={() => handleUnitClick(u)}
                      className="flex w-full items-center gap-3 rounded-lg border border-transparent p-2 text-left transition-colors hover:border-border hover:bg-accent/40 min-h-[44px]"
                      aria-label={`Practice ${u.label}: ${u.accuracy}% accuracy`}
                    >
                      <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-success/10 text-xs font-bold text-success" aria-hidden>
                        {i + 1}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="truncate text-sm font-medium">{u.label}</div>
                          <div className="shrink-0 text-sm font-bold tabular-nums text-success">{u.accuracy}%</div>
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-success/70"
                              style={{ width: `${u.accuracy}%` }}
                              aria-hidden
                            />
                          </div>
                          <span className="shrink-0 text-[11px] text-muted-foreground">{u.attempts} tries</span>
                          <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                        </div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>

        {/* ===== Study Activity Heat Map ===== */}
        <SectionCard
          title="Study Activity"
          description="Daily question attempts over the last 12 weeks"
          icon={<CalendarDays className="size-4" />}
        >
          <div className="overflow-x-auto pb-2">
            <div className="flex gap-2 min-w-max">
              {/* Day-of-week labels */}
              <div className="flex flex-col gap-1 pt-5" aria-hidden>
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => (
                  <span
                    key={d}
                    className={cn(
                      'h-3.5 text-[10px] leading-3.5 text-muted-foreground',
                      i % 2 === 1 ? 'opacity-100' : 'opacity-0',
                    )}
                  >
                    {d}
                  </span>
                ))}
              </div>
              {/* Weeks grid */}
              <div className="flex-1">
                {/* Month labels */}
                <div className="mb-1 flex gap-1 text-[10px] text-muted-foreground" aria-hidden>
                  {analytics.heatWeeks.map((week, i) => {
                    const showMonth =
                      i === 0 || week.firstDay.getMonth() !== analytics.heatWeeks[i - 1].firstDay.getMonth()
                    return (
                      <span key={i} className="w-3.5 text-left leading-3">
                        {showMonth ? week.firstDay.toLocaleString(undefined, { month: 'short' }) : ''}
                      </span>
                    )
                  })}
                </div>
                {/* Day cells (grid-rows-7 grid-flow-col) */}
                <div className="grid grid-rows-7 grid-flow-col gap-1">
                  {analytics.heatWeeks.flatMap((week, wi) =>
                    week.days.map((day) => (
                      <Tooltip key={`${wi}-${day.ts}`}>
                        <TooltipTrigger asChild>
                          <div
                            className={cn(
                              'size-3.5 rounded-sm',
                              day.isFuture ? 'bg-transparent' : heatColor(day.count),
                              day.isToday && 'ring-1 ring-ring ring-offset-1 ring-offset-background',
                            )}
                            role="img"
                            aria-label={day.isFuture ? 'No data' : `${day.count} questions on ${dateKey(day.ts)}`}
                          />
                        </TooltipTrigger>
                        <TooltipContent side="top" className="text-xs">
                          {day.isFuture
                            ? 'No data yet'
                            : `${day.count} question${day.count === 1 ? '' : 's'} on ${dateKey(day.ts)}`}
                        </TooltipContent>
                      </Tooltip>
                    )),
                  )}
                </div>
              </div>
            </div>
          </div>
          {/* Legend */}
          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span>Less</span>
            <div className="flex items-center gap-1">
              <span className="size-3 rounded-sm bg-muted" aria-hidden />
              <span className="size-3 rounded-sm bg-primary/30" aria-hidden />
              <span className="size-3 rounded-sm bg-primary/60" aria-hidden />
              <span className="size-3 rounded-sm bg-primary" aria-hidden />
            </div>
            <span>More</span>
            <div className="ml-auto flex flex-wrap gap-3 text-[11px]">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-primary/30" aria-hidden /> 1–2
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-primary/60" aria-hidden /> 3–5
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-primary" aria-hidden /> 6+
              </span>
            </div>
          </div>
        </SectionCard>

        {/* ===== Bloom Level Performance ===== */}
        <SectionCard
          title="Bloom&apos;s Taxonomy Performance"
          description="Accuracy % across cognitive levels"
          icon={<Layers className="size-4" />}
        >
          <div className="h-64 w-full sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.bloomStats} margin={{ top: 20, right: 10, bottom: 0, left: -16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="level"
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--border)' }}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${v}%`}
                />
                <RTooltip
                  cursor={{ fill: 'var(--muted)', opacity: 0.3 }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload || payload.length === 0) return null
                    const p = payload[0].payload as BloomStat
                    return (
                      <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
                        <div className="font-medium text-popover-foreground">{label}</div>
                        <div className="mt-1 text-muted-foreground">
                          {p.attempts} attempt{p.attempts === 1 ? '' : 's'}
                        </div>
                        <div className="font-medium" style={{ color: accuracyHex(p.accuracy) }}>
                          {p.attempts > 0 ? `${p.accuracy}% accuracy` : 'No attempts'}
                        </div>
                      </div>
                    )
                  }}
                />
                <Bar dataKey="accuracy" radius={[6, 6, 0, 0]} maxBarSize={56}>
                  {analytics.bloomStats.map((entry) => (
                    <Cell key={entry.level} fill={entry.attempts > 0 ? accuracyHex(entry.accuracy) : 'var(--muted)'} />
                  ))}
                  <LabelList
                    dataKey="attempts"
                    position="top"
                    formatter={(v: number) => (v > 0 ? `${v}` : '')}
                    style={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
            {analytics.bloomStats.map((b) => (
              <div key={b.level} className="flex items-start gap-2 rounded-md bg-muted/30 px-2.5 py-1.5">
                <Badge variant="outline" className="shrink-0 border-primary/30 text-[10px] text-primary">
                  {b.level}
                </Badge>
                <span className="text-muted-foreground">{BLOOM_EXPLANATIONS[b.level]}</span>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* ===== MCQ Type Performance ===== */}
        <SectionCard
          title="MCQ Type Performance"
          description="Accuracy % by question type"
          icon={<BarChart2 className="size-4" />}
        >
          {analytics.mcqStats.length === 0 ? (
            <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
              No data yet.
            </div>
          ) : (
            <div className="h-72 w-full sm:h-96">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.mcqStats}
                  layout="vertical"
                  margin={{ top: 5, right: 30, bottom: 0, left: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--border)' }}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                    width={120}
                  />
                  <RTooltip
                    cursor={{ fill: 'var(--muted)', opacity: 0.3 }}
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null
                      const p = payload[0].payload as McqStat
                      return (
                        <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
                          <div className="font-medium text-popover-foreground">{p.label}</div>
                          <div className="mt-1 text-muted-foreground">
                            {p.attempts} attempt{p.attempts === 1 ? '' : 's'}
                          </div>
                          <div className="font-medium" style={{ color: p.color }}>
                            {p.accuracy}% accuracy
                          </div>
                        </div>
                      )
                    }}
                  />
                  <Bar dataKey="accuracy" radius={[0, 6, 6, 0]} maxBarSize={28}>
                    {analytics.mcqStats.map((entry) => (
                      <Cell key={entry.type} fill={entry.color} />
                    ))}
                    <LabelList
                      dataKey="accuracy"
                      position="right"
                      formatter={(v: number) => `${v}%`}
                      style={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionCard>

        {/* ===== Exam Sessions History ===== */}
        <SectionCard
          title="Exam Sessions"
          description="Recent exam results — click to review"
          icon={<Award className="size-4" />}
        >
          {hasSessions ? (
            <ul className="divide-y">
              {analytics.recentSessions.map((session) => {
                const scorePct = session.questionCount > 0 ? round((session.score / session.questionCount) * 100) : 0
                const date = session.completedAt || session.startedAt
                return (
                  <li key={session.id}>
                    <button
                      type="button"
                      onClick={() => handleSessionClick(session)}
                      className="flex w-full items-center gap-3 py-3 text-left transition-colors hover:bg-accent/40 min-h-[44px] sm:px-2 sm:py-3.5"
                      aria-label={`Open exam results from ${formatDateTime(date)}: ${session.score} of ${session.questionCount} correct`}
                    >
                      <div
                        className={cn(
                          'flex size-11 shrink-0 items-center justify-center rounded-lg text-sm font-bold tabular-nums',
                          scorePct >= 80
                            ? 'bg-success/10 text-success'
                            : scorePct >= 60
                              ? 'bg-warning/10 text-warning'
                              : 'bg-destructive/10 text-destructive',
                        )}
                        aria-hidden
                      >
                        {scorePct}%
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="text-sm font-semibold tabular-nums">
                            {session.score} / {session.questionCount}
                          </span>
                          <span className="text-xs text-muted-foreground">·</span>
                          <span className="text-xs text-muted-foreground">{formatDateTime(date)}</span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Timer className="size-3" aria-hidden />
                            {formatDuration(session.durationMs)}
                          </span>
                          {session.timeLimitMin ? (
                            <span className="flex items-center gap-1">
                              <Clock className="size-3" aria-hidden />
                              {session.timeLimitMin}m limit
                            </span>
                          ) : null}
                          {session.subjects.length > 0 ? (
                            <span className="flex items-center gap-1">
                              <BookOpen className="size-3" aria-hidden />
                              <span className="truncate">{session.subjects.join(', ')}</span>
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="flex h-32 flex-col items-center justify-center text-center">
              <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground" aria-hidden>
                <Award className="size-5" />
              </div>
              <p className="mt-2 text-sm text-muted-foreground">No exam sessions yet.</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3 h-9"
                onClick={() => setView('exam')}
              >
                <Sparkles className="size-3.5" />
                Take your first exam
              </Button>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  )
}
