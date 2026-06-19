'use client'

import * as React from 'react'
import { useAppStore } from '@/lib/store'
import type { QuestionAttempt, PracticeSessionConfig } from '@/lib/types'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  Search,
  Target,
  BookOpen,
  Bookmark,
  TrendingUp,
  Flame,
  Zap,
  Clock,
  ChevronRight,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Play,
  Shuffle,
  Layers,
  Timer,
  BookMarked,
  ArrowRight,
  GraduationCap,
  BarChart3,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

// ===== Constants & helpers =====

const DAY_MS = 86_400_000

type Tint = 'primary' | 'secondary' | 'success' | 'warning' | 'destructive'

function startOfDay(ts: number): number {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function formatDateShort(ts: number): string {
  const d = new Date(ts)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

function formatGreeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

function formatLongDate(): string {
  return new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

function heatColor(count: number): string {
  if (count === 0) return 'bg-muted'
  if (count <= 2) return 'bg-primary/30'
  if (count <= 5) return 'bg-primary/55'
  if (count <= 9) return 'bg-primary/80'
  return 'bg-primary'
}

function accuracyColor(acc: number): string {
  if (acc >= 80) return 'text-success'
  if (acc >= 60) return 'text-warning'
  return 'text-destructive'
}

const TINT_BG: Record<Tint, string> = {
  primary: 'bg-primary/10 text-primary',
  secondary: 'bg-secondary/10 text-secondary',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  destructive: 'bg-destructive/10 text-destructive',
}

// ===== Computed stats =====

interface ComputedStats {
  totalQuestions: number
  attemptedCount: number
  totalAttempts: number
  correctAttempts: number
  accuracy: number
  bookmarksCount: number
  srsDueCount: number
  lastAttempt: QuestionAttempt | null
  accuracyTrend: { date: string; accuracy: number | null; label: string }[]
  currentStreak: number
  weeklyCount: number
  heatmap: { date: number; count: number; label: string }[]
  weakestAreas: { subject: string; grade: string; accuracy: number; total: number }[]
  subjectStats: {
    subject: string
    total: number
    attempted: number
    correct: number
    accuracy: number
  }[]
}

// ===== Main component =====

export function DashboardView() {
  const questions = useAppStore((s) => s.questions)
  const tree = useAppStore((s) => s.tree)
  const attempts = useAppStore((s) => s.attempts)
  const bookmarks = useAppStore((s) => s.bookmarks)
  const srs = useAppStore((s) => s.srs)
  const setView = useAppStore((s) => s.setView)
  const setBrowse = useAppStore((s) => s.setBrowse)
  const startPractice = useAppStore((s) => s.startPractice)

  const stats = React.useMemo<ComputedStats>(() => {
    const totalQuestions = questions.length
    const bookmarksCount = bookmarks.size

    // SRS due today
    const now = Date.now()
    let srsDueCount = 0
    for (const sched of srs.values()) {
      if (sched.dueDate <= now) srsDueCount++
    }

    // Attempts stats
    const totalAttempts = attempts.length
    const attemptedIds = new Set<string>()
    let correctAttempts = 0
    for (const a of attempts) {
      attemptedIds.add(a.questionId)
      if (a.correct) correctAttempts++
    }
    const attemptedCount = attemptedIds.size
    const accuracy = totalAttempts > 0 ? (correctAttempts / totalAttempts) * 100 : 0

    // Last attempt
    let lastAttempt: QuestionAttempt | null = null
    for (const a of attempts) {
      if (!lastAttempt || a.timestamp > lastAttempt.timestamp) lastAttempt = a
    }

    // Per-day attempt counts
    const dayMap = new Map<number, number>()
    for (const a of attempts) {
      const day = startOfDay(a.timestamp)
      dayMap.set(day, (dayMap.get(day) || 0) + 1)
    }

    // Accuracy trend - last 14 days
    const todayStart = startOfDay(now)
    const accuracyTrend: { date: string; accuracy: number | null; label: string }[] = []
    for (let i = 13; i >= 0; i--) {
      const dayStart = todayStart - i * DAY_MS
      const dayEnd = dayStart + DAY_MS
      const dayAttempts = attempts.filter((a) => a.timestamp >= dayStart && a.timestamp < dayEnd)
      if (dayAttempts.length === 0) {
        accuracyTrend.push({
          date: formatDateShort(dayStart),
          accuracy: null,
          label: new Date(dayStart).toLocaleDateString(),
        })
      } else {
        const correct = dayAttempts.filter((a) => a.correct).length
        accuracyTrend.push({
          date: formatDateShort(dayStart),
          accuracy: Math.round((correct / dayAttempts.length) * 100),
          label: new Date(dayStart).toLocaleDateString(),
        })
      }
    }

    // Streak - consecutive days with attempts (today optional)
    let currentStreak = 0
    let cursor = todayStart
    if (!dayMap.has(todayStart)) cursor = todayStart - DAY_MS
    while (dayMap.has(cursor)) {
      currentStreak++
      cursor -= DAY_MS
    }

    // Weekly count (last 7 days)
    const weekStart = todayStart - 6 * DAY_MS
    let weeklyCount = 0
    for (const a of attempts) {
      if (a.timestamp >= weekStart) weeklyCount++
    }

    // Heatmap (last 30 days)
    const heatmap: { date: number; count: number; label: string }[] = []
    for (let i = 29; i >= 0; i--) {
      const dayStart = todayStart - i * DAY_MS
      const count = dayMap.get(dayStart) || 0
      heatmap.push({
        date: dayStart,
        count,
        label: new Date(dayStart).toLocaleDateString(),
      })
    }

    // Weakest areas - subject + grade with >= 3 attempts
    const groupMap = new Map<
      string,
      { subject: string; grade: string; correct: number; total: number }
    >()
    for (const a of attempts) {
      const key = `${a.subject}__${a.grade}`
      if (!groupMap.has(key)) {
        groupMap.set(key, { subject: a.subject, grade: a.grade, correct: 0, total: 0 })
      }
      const g = groupMap.get(key)!
      g.total++
      if (a.correct) g.correct++
    }
    const weakestAreas = Array.from(groupMap.values())
      .filter((g) => g.total >= 3)
      .map((g) => ({
        subject: g.subject,
        grade: g.grade,
        accuracy: (g.correct / g.total) * 100,
        total: g.total,
      }))
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 3)

    // Subject stats from tree
    const subjectStatsMap = new Map<
      string,
      { total: number; attempted: Set<string>; correct: number; attemptsCount: number }
    >()
    for (const t of tree) {
      subjectStatsMap.set(t.subject, {
        total: t.count,
        attempted: new Set(),
        correct: 0,
        attemptsCount: 0,
      })
    }
    for (const a of attempts) {
      const s = subjectStatsMap.get(a.subject)
      if (!s) continue
      s.attempted.add(a.questionId)
      s.attemptsCount++
      if (a.correct) s.correct++
    }
    const subjectStats = Array.from(subjectStatsMap.entries()).map(([subject, s]) => ({
      subject,
      total: s.total,
      attempted: s.attempted.size,
      correct: s.correct,
      accuracy: s.attemptsCount > 0 ? (s.correct / s.attemptsCount) * 100 : 0,
    }))

    return {
      totalQuestions,
      attemptedCount,
      totalAttempts,
      correctAttempts,
      accuracy,
      bookmarksCount,
      srsDueCount,
      lastAttempt,
      accuracyTrend,
      currentStreak,
      weeklyCount,
      heatmap,
      weakestAreas,
      subjectStats,
    }
  }, [questions, tree, attempts, bookmarks, srs])

  // ===== Handlers =====

  const handleQuickSearch = React.useCallback(() => setView('search'), [setView])

  const handleRandom20 = React.useCallback(() => {
    const ids = questions.map((q) => q.question_id)
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[ids[i], ids[j]] = [ids[j], ids[i]]
    }
    const config: PracticeSessionConfig = {
      questionIds: ids.slice(0, Math.min(20, ids.length)),
      title: 'Random 20 Questions',
      shuffle: true,
      timeLimitMin: null,
      source: 'random',
    }
    startPractice(config)
  }, [questions, startPractice])

  const handleCustomSession = React.useCallback(() => setView('session-builder'), [setView])
  const handleTimedExam = React.useCallback(() => setView('exam'), [setView])
  const handleMyBookmarks = React.useCallback(
    () => setView('browse', { bookmarksOnly: true }),
    [setView]
  )

  const handleResume = React.useCallback(() => {
    const a = stats.lastAttempt
    if (!a) {
      handleRandom20()
      return
    }
    // Resume by practicing questions from the same subject+grade+unit
    const ids = questions
      .filter((q) => q.subject === a.subject && q.grade === a.grade && q.unit === a.unit)
      .map((q) => q.question_id)
    if (ids.length === 0) {
      setBrowse(a.subject, a.grade, a.unit)
      setView('browse')
      return
    }
    const config: PracticeSessionConfig = {
      questionIds: ids,
      title: `${a.subject} · ${a.grade} · ${a.unit}`,
      shuffle: true,
      timeLimitMin: null,
      source: 'unit',
    }
    startPractice(config)
  }, [stats.lastAttempt, questions, startPractice, setBrowse, setView, handleRandom20])

  const handleReviewWeakest = React.useCallback(() => setView('revision'), [setView])

  const handleSubjectClick = React.useCallback(
    (subject: string) => {
      setBrowse(subject, null, null)
      setView('browse')
    },
    [setBrowse, setView]
  )

  const hasAttempts = stats.totalAttempts > 0

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6 animate-fade-in">
      {/* 1. Welcome header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {formatGreeting()} <span aria-hidden="true">👋</span>
            </h1>
            {stats.srsDueCount > 0 && (
              <Badge className="bg-warning text-warning-foreground gap-1">
                <Zap className="w-3 h-3" aria-hidden="true" />
                {stats.srsDueCount} due today
              </Badge>
            )}
          </div>
          <p className="text-sm sm:text-base text-muted-foreground">
            {formatLongDate()} · Ready to ace your next exam?
          </p>
        </div>
        <Button
          variant="outline"
          onClick={handleQuickSearch}
          className="h-11 gap-2 w-full sm:w-auto flex-shrink-0"
        >
          <Search className="w-4 h-4" aria-hidden="true" />
          Quick Search
        </Button>
      </header>

      {/* 2. Stat cards row */}
      <section
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
        aria-label="Key statistics"
      >
        <StatCard
          label="Total Questions"
          value={stats.totalQuestions.toLocaleString()}
          subtitle="In your library"
          icon={<BookOpen className="w-5 h-5" />}
          tint="primary"
        />
        <StatCard
          label="Attempted"
          value={stats.attemptedCount.toLocaleString()}
          subtitle={
            hasAttempts
              ? `${stats.totalAttempts.toLocaleString()} total attempts`
              : 'No attempts yet'
          }
          icon={<Target className="w-5 h-5" />}
          tint="secondary"
        />
        <StatCard
          label="Accuracy"
          value={hasAttempts ? `${stats.accuracy.toFixed(0)}%` : '—'}
          subtitle={
            hasAttempts
              ? `${stats.correctAttempts}/${stats.totalAttempts} correct`
              : 'Start practicing'
          }
          icon={<TrendingUp className="w-5 h-5" />}
          tint="success"
        />
        <StatCard
          label="Bookmarks"
          value={stats.bookmarksCount.toLocaleString()}
          subtitle={stats.bookmarksCount === 0 ? 'No saves yet' : 'Saved questions'}
          icon={<Bookmark className="w-5 h-5" />}
          tint="warning"
        />
      </section>

      {/* 3. Continue Where You Left Off */}
      <section>
        <Card className="p-5 sm:p-6 card-hover">
          {stats.lastAttempt ? (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start gap-4 min-w-0 flex-1">
                <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Clock className="w-6 h-6 text-primary" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
                    Continue Where You Left Off
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 text-sm">
                    <Badge variant="outline" className="bg-primary/5">
                      {stats.lastAttempt.subject}
                    </Badge>
                    <ChevronRight
                      className="w-3 h-3 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Badge variant="outline" className="bg-secondary/5">
                      {stats.lastAttempt.grade}
                    </Badge>
                    <ChevronRight
                      className="w-3 h-3 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Badge variant="outline" className="bg-accent">
                      {stats.lastAttempt.unit}
                    </Badge>
                    <ChevronRight
                      className="w-3 h-3 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span className="font-mono text-xs text-muted-foreground truncate max-w-[160px]">
                      {stats.lastAttempt.questionId}
                    </span>
                  </div>
                  <p className="text-xs mt-2">
                    {stats.lastAttempt.correct ? (
                      <span className="text-success inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        Solved correctly last time
                      </span>
                    ) : (
                      <span className="text-destructive inline-flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" aria-hidden="true" />
                        Missed last attempt — give it another try
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <Button
                onClick={handleResume}
                className="h-11 gap-2 w-full sm:w-auto flex-shrink-0"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                Resume
              </Button>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start gap-4 min-w-0 flex-1">
                <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-accent flex items-center justify-center">
                  <Sparkles className="w-6 h-6 text-accent-foreground" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
                    Get Started
                  </p>
                  <p className="text-base font-semibold mb-1">
                    Start practicing to see your progress here
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Jump into a quick 20-question random session to warm up.
                  </p>
                </div>
              </div>
              <Button
                onClick={handleRandom20}
                className="h-11 gap-2 w-full sm:w-auto flex-shrink-0"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                Start Practicing
              </Button>
            </div>
          )}
        </Card>
      </section>

      {/* 4. Two-column grid: Accuracy Trend + Study Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
        {/* Accuracy Trend */}
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4 gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-success/10 flex items-center justify-center flex-shrink-0">
                <TrendingUp className="w-4 h-4 text-success" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 className="font-semibold text-sm">Accuracy Trend</h3>
                <p className="text-xs text-muted-foreground">Last 14 days</p>
              </div>
            </div>
            {hasAttempts && (
              <Badge variant="outline" className="bg-success/5 text-success flex-shrink-0">
                {stats.accuracy.toFixed(0)}% overall
              </Badge>
            )}
          </div>
          {hasAttempts ? (
            <div className="h-56 sm:h-64 -ml-2" role="img" aria-label="Accuracy trend chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={stats.accuracyTrend}
                  margin={{ top: 8, right: 8, bottom: 0, left: -16 }}
                >
                  <defs>
                    <linearGradient id="accGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--border)' }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v: number) => `${v}%`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--popover)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: 'var(--popover-foreground)',
                    }}
                    labelStyle={{ color: 'var(--muted-foreground)' }}
                    formatter={(value: number | null) => [
                      value === null ? 'No attempts' : `${value}%`,
                      'Accuracy',
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="accuracy"
                    stroke="var(--primary)"
                    strokeWidth={2.5}
                    fill="url(#accGradient)"
                    connectNulls={false}
                    dot={{ r: 3, fill: 'var(--primary)', strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: 'var(--primary)' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={<TrendingUp className="w-7 h-7" />}
              title="No data yet"
              description="Start practicing to see your daily accuracy trend here."
            />
          )}
        </Card>

        {/* Study Activity */}
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-lg bg-warning/10 flex items-center justify-center flex-shrink-0">
              <Flame className="w-4 h-4 text-warning" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-semibold text-sm">Study Activity</h3>
              <p className="text-xs text-muted-foreground">Last 30 days</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-5">
            <div className="p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-1.5 text-warning mb-1">
                <Flame className="w-4 h-4" aria-hidden="true" />
                <span className="text-xs text-muted-foreground">Current streak</span>
              </div>
              <p className="text-2xl font-bold tabular-nums">
                {stats.currentStreak}
                <span className="text-sm font-medium text-muted-foreground ml-1">
                  {stats.currentStreak === 1 ? 'day' : 'days'}
                </span>
              </p>
            </div>
            <div className="p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-1.5 text-primary mb-1">
                <Target className="w-4 h-4" aria-hidden="true" />
                <span className="text-xs text-muted-foreground">This week</span>
              </div>
              <p className="text-2xl font-bold tabular-nums">
                {stats.weeklyCount}
                <span className="text-sm font-medium text-muted-foreground ml-1">
                  {stats.weeklyCount === 1 ? 'attempt' : 'attempts'}
                </span>
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs text-muted-foreground mb-2">Activity heatmap</p>
            {hasAttempts ? (
              <div
                className="grid grid-cols-10 gap-1.5"
                role="img"
                aria-label="Activity heatmap for the last 30 days"
              >
                {stats.heatmap.map((day) => {
                  const isToday = startOfDay(Date.now()) === day.date
                  return (
                    <div
                      key={day.date}
                      title={`${day.label}: ${day.count} ${
                        day.count === 1 ? 'attempt' : 'attempts'
                      }`}
                      className={`aspect-square rounded-sm ${heatColor(day.count)} ${
                        isToday ? 'ring-2 ring-primary ring-offset-1 ring-offset-card' : ''
                      }`}
                    />
                  )
                })}
              </div>
            ) : (
              <EmptyState
                icon={<Flame className="w-7 h-7" />}
                title="No activity yet"
                description="Your daily activity will appear here."
                compact
              />
            )}
          </div>
        </Card>
      </section>

      {/* 5. Weakest Areas */}
      <section>
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4 gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-destructive/10 flex items-center justify-center flex-shrink-0">
                <AlertCircle
                  className="w-4 h-4 text-destructive"
                  aria-hidden="true"
                />
              </div>
              <div className="min-w-0">
                <h3 className="font-semibold text-sm">Weakest Areas</h3>
                <p className="text-xs text-muted-foreground">
                  Subject × grade combos with 3+ attempts
                </p>
              </div>
            </div>
            {stats.weakestAreas.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleReviewWeakest}
                className="h-9 gap-1 flex-shrink-0"
              >
                Review All
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
            )}
          </div>
          {stats.weakestAreas.length > 0 ? (
            <ul className="space-y-2">
              {stats.weakestAreas.map((area, idx) => (
                <li key={`${area.subject}-${area.grade}-${idx}`}>
                  <button
                    onClick={handleReviewWeakest}
                    className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors text-left min-h-[44px]"
                  >
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-destructive/10 flex items-center justify-center">
                      <span className="text-xs font-bold text-destructive">
                        #{idx + 1}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                        <span className="font-medium text-sm truncate">
                          {area.subject}
                        </span>
                        <Badge variant="outline" className="text-xs">
                          {area.grade}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          · {area.total} attempts
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full bg-destructive/70 transition-all"
                            style={{ width: `${area.accuracy}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold text-destructive tabular-nums w-12 text-right">
                          {area.accuracy.toFixed(0)}%
                        </span>
                      </div>
                    </div>
                    <ChevronRight
                      className="w-4 h-4 text-muted-foreground flex-shrink-0"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<CheckCircle2 className="w-7 h-7" />}
              title="Nothing to improve yet"
              description={
                hasAttempts
                  ? 'You need at least 3 attempts per subject+grade to identify weak spots.'
                  : 'Start practicing to identify your weak areas.'
              }
              compact
            />
          )}
        </Card>
      </section>

      {/* 6. Quick Practice */}
      <section>
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Zap className="w-4 h-4 text-primary" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-semibold text-sm">Quick Practice</h3>
              <p className="text-xs text-muted-foreground">Jump into a session</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <QuickAction
              icon={<Shuffle className="w-5 h-5" />}
              label="Random 20 Questions"
              description="Mix from all subjects"
              onClick={handleRandom20}
              tint="primary"
            />
            <QuickAction
              icon={<Layers className="w-5 h-5" />}
              label="Custom Session"
              description="Pick subjects & units"
              onClick={handleCustomSession}
              tint="secondary"
            />
            <QuickAction
              icon={<Timer className="w-5 h-5" />}
              label="Timed Exam"
              description="Simulate test conditions"
              onClick={handleTimedExam}
              tint="warning"
            />
            <QuickAction
              icon={<BookMarked className="w-5 h-5" />}
              label="My Bookmarks"
              description={
                stats.bookmarksCount === 0
                  ? 'No bookmarks yet'
                  : `${stats.bookmarksCount} saved`
              }
              onClick={handleMyBookmarks}
              tint="success"
              disabled={stats.bookmarksCount === 0}
            />
          </div>
        </Card>
      </section>

      {/* 7. Subject Overview */}
      <section>
        <div className="flex items-center justify-between mb-4 gap-2">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight">Subjects</h2>
            <p className="text-sm text-muted-foreground">
              Pick a subject to browse its questions
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setView('analytics')}
            className="h-9 gap-1 flex-shrink-0"
          >
            <BarChart3 className="w-4 h-4" aria-hidden="true" />
            Analytics
          </Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {tree.map((node) => {
            const subjStat = stats.subjectStats.find((s) => s.subject === node.subject)
            const total = node.count
            const attempted = subjStat?.attempted ?? 0
            const accuracy = subjStat?.accuracy ?? 0
            const pct = total > 0 ? (attempted / total) * 100 : 0
            return (
              <button
                key={node.subject}
                onClick={() => handleSubjectClick(node.subject)}
                className="text-left min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
              >
                <Card className="p-5 h-full card-hover hover:border-primary/40 hover:shadow-md transition-all">
                  <div className="flex items-start justify-between mb-3 gap-2">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <GraduationCap
                        className="w-5 h-5 text-primary"
                        aria-hidden="true"
                      />
                    </div>
                    <Badge variant="outline" className="text-xs flex-shrink-0">
                      {node.grades.length}{' '}
                      {node.grades.length === 1 ? 'grade' : 'grades'}
                    </Badge>
                  </div>
                  <h3 className="font-semibold text-sm mb-1 truncate" title={node.subject}>
                    {node.subject}
                  </h3>
                  <p className="text-xs text-muted-foreground mb-3">
                    {total.toLocaleString()} questions · {attempted} attempted
                  </p>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Progress</span>
                      <span className="font-medium tabular-nums">{pct.toFixed(0)}%</span>
                    </div>
                    <Progress value={pct} className="h-1.5" />
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-muted-foreground">Accuracy</span>
                      <span
                        className={`font-medium tabular-nums ${
                          attempted > 0 ? accuracyColor(accuracy) : 'text-muted-foreground'
                        }`}
                      >
                        {attempted > 0 ? `${accuracy.toFixed(0)}%` : '—'}
                      </span>
                    </div>
                  </div>
                </Card>
              </button>
            )
          })}
        </div>
      </section>
    </div>
  )
}

// ===== Sub-components =====

function StatCard({
  label,
  value,
  subtitle,
  icon,
  tint,
}: {
  label: string
  value: string
  subtitle: string
  icon: React.ReactNode
  tint: Tint
}) {
  return (
    <Card className="p-4 sm:p-5 card-hover">
      <div className="flex items-center justify-between mb-2 gap-2">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider truncate">
          {label}
        </span>
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${TINT_BG[tint]}`}
        >
          {icon}
        </div>
      </div>
      <p className="text-2xl sm:text-3xl font-bold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground mt-1 truncate">{subtitle}</p>
    </Card>
  )
}

function QuickAction({
  icon,
  label,
  description,
  onClick,
  tint,
  disabled,
}: {
  icon: React.ReactNode
  label: string
  description: string
  onClick: () => void
  tint: Tint
  disabled?: boolean
}) {
  const tintBg: Record<Tint, string> = {
    primary: 'bg-primary/10 text-primary group-hover:bg-primary/20',
    secondary: 'bg-secondary/10 text-secondary group-hover:bg-secondary/20',
    success: 'bg-success/10 text-success group-hover:bg-success/20',
    warning: 'bg-warning/10 text-warning group-hover:bg-warning/20',
    destructive: 'bg-destructive/10 text-destructive group-hover:bg-destructive/20',
  }
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="group flex items-center gap-3 p-4 rounded-lg border bg-card hover:bg-muted/50 hover:border-primary/40 transition-all min-h-[44px] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-card disabled:hover:border-border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <div
        className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${tintBg[tint]}`}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm">{label}</p>
        <p className="text-xs text-muted-foreground truncate">{description}</p>
      </div>
      <ArrowRight
        className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all flex-shrink-0"
        aria-hidden="true"
      />
    </button>
  )
}

function EmptyState({
  icon,
  title,
  description,
  compact,
}: {
  icon: React.ReactNode
  title: string
  description: string
  compact?: boolean
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        compact ? 'py-4' : 'py-8'
      }`}
    >
      <div
        className={`w-12 h-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground mb-2 ${
          compact ? '' : 'mb-3'
        }`}
      >
        {icon}
      </div>
      <p className="font-medium text-sm">{title}</p>
      <p className="text-xs text-muted-foreground mt-1 max-w-xs">{description}</p>
    </div>
  )
}
