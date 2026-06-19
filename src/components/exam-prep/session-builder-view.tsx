'use client'

import * as React from 'react'
import { useAppStore } from '@/lib/store'
import type {
  Difficulty,
  BloomLevel,
  McqType,
  PracticeSessionConfig,
} from '@/lib/types'
import { MCQ_TYPES } from '@/lib/types'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  Dna,
  FlaskConical,
  Calculator,
  Atom,
  ChevronDown,
  ChevronRight,
  Clock,
  Shuffle,
  Bookmark,
  AlertCircle,
  Sparkles,
  Save,
  Trash2,
  FolderOpen,
  Play,
  Layers,
  ArrowLeft,
  Check,
  GraduationCap,
  BookOpen,
  Gauge,
  BrainCircuit,
  Tags,
  Hash,
  SlidersHorizontal,
  Eye,
} from 'lucide-react'
import { toast } from 'sonner'

// ===== Constants =====

interface SubjectMeta {
  name: string
  icon: typeof Dna
  tint: string
  bg: string
}

const SUBJECTS: SubjectMeta[] = [
  {
    name: 'Biology',
    icon: Dna,
    tint: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-500/10',
  },
  {
    name: 'Chemistry',
    icon: FlaskConical,
    tint: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-amber-500/10',
  },
  {
    name: 'Math',
    icon: Calculator,
    tint: 'text-teal-600 dark:text-teal-400',
    bg: 'bg-teal-500/10',
  },
  {
    name: 'Physics',
    icon: Atom,
    tint: 'text-rose-600 dark:text-rose-400',
    bg: 'bg-rose-500/10',
  },
]

const GRADES = ['9', '10', '11', '12']
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard']
const BLOOM_LEVELS: BloomLevel[] = [
  'Remember',
  'Understand',
  'Apply',
  'Analyse',
  'Evaluate',
  'Create',
]
const COUNT_OPTIONS: (number | 'all')[] = [5, 10, 15, 20, 30, 50, 'all']
const TIME_OPTIONS: { label: string; value: number }[] = [
  { label: '15 min', value: 15 },
  { label: '30 min', value: 30 },
  { label: '45 min', value: 45 },
  { label: '60 min', value: 60 },
  { label: 'Unlimited', value: 0 },
]

interface PresetConfig {
  subjects: string[]
  grades: string[]
  units: string[]
  difficulties: Difficulty[]
  bloomLevels: BloomLevel[]
  mcqTypes: McqType[]
  questionCount: number | 'all'
  timerOn: boolean
  timeLimitMin: number
  randomOrder: boolean
  wrongOnly: boolean
  bookmarkedOnly: boolean
}

interface Preset {
  name: string
  config: PresetConfig
}

const PRESETS_KEY = 'examprep.presets'

function loadPresets(): Preset[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(PRESETS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed as Preset[]
  } catch {
    return []
  }
}

function savePresetsToStorage(presets: Preset[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(PRESETS_KEY, JSON.stringify(presets))
  } catch (e) {
    console.error('Failed to save presets', e)
  }
}

// ===== Component =====

export function SessionBuilderView() {
  const questions = useAppStore((s) => s.questions)
  const tree = useAppStore((s) => s.tree)
  const attempts = useAppStore((s) => s.attempts)
  const bookmarks = useAppStore((s) => s.bookmarks)
  const startPractice = useAppStore((s) => s.startPractice)
  const setView = useAppStore((s) => s.setView)

  // ===== Selection state =====
  const [subjects, setSubjects] = React.useState<string[]>([])
  const [grades, setGrades] = React.useState<string[]>([])
  const [units, setUnits] = React.useState<string[]>([])
  const [difficulties, setDifficulties] = React.useState<Difficulty[]>([
    'easy',
    'medium',
    'hard',
  ])
  const [bloomLevels, setBloomLevels] = React.useState<BloomLevel[]>([])
  const [mcqTypes, setMcqTypes] = React.useState<McqType[]>([])
  const [questionCount, setQuestionCount] = React.useState<number | 'all'>(20)
  const [timerOn, setTimerOn] = React.useState(false)
  const [timeLimitMin, setTimeLimitMin] = React.useState(30)
  const [randomOrder, setRandomOrder] = React.useState(true)
  const [wrongOnly, setWrongOnly] = React.useState(false)
  const [bookmarkedOnly, setBookmarkedOnly] = React.useState(false)

  // ===== Presets state =====
  const [presets, setPresets] = React.useState<Preset[]>([])
  const [presetName, setPresetName] = React.useState('')

  // ===== Collapsibles =====
  const [bloomOpen, setBloomOpen] = React.useState(false)
  const [mcqOpen, setMcqOpen] = React.useState(false)

  // Hydrate presets on mount
  React.useEffect(() => {
    setPresets(loadPresets())
  }, [])

  // ===== Derived data =====

  const subjectCounts = React.useMemo(() => {
    const counts: Record<string, number> = {}
    for (const q of questions) {
      counts[q.subject] = (counts[q.subject] || 0) + 1
    }
    return counts
  }, [questions])

  const availableSubjects = React.useMemo(() => {
    const treeSubjects = new Set(tree.map((t) => t.subject))
    return SUBJECTS.filter((s) => treeSubjects.has(s.name))
  }, [tree])

  const availableGrades = React.useMemo(() => {
    const set = new Set<string>()
    for (const t of tree) {
      if (subjects.length === 0 || subjects.includes(t.subject)) {
        for (const g of t.grades) set.add(g.grade)
      }
    }
    return GRADES.filter((g) => set.has(g))
  }, [tree, subjects])

  interface UnitGroup {
    subject: string
    grade: string
    units: { unit: string; count: number }[]
  }

  const unitGroups: UnitGroup[] = React.useMemo(() => {
    const groups: UnitGroup[] = []
    for (const t of tree) {
      if (subjects.length && !subjects.includes(t.subject)) continue
      for (const g of t.grades) {
        if (grades.length && !grades.includes(g.grade)) continue
        groups.push({ subject: t.subject, grade: g.grade, units: g.units })
      }
    }
    return groups
  }, [tree, subjects, grades])

  // Prune units that are no longer in any visible group
  React.useEffect(() => {
    setUnits((prev) => {
      if (prev.length === 0) return prev
      const visible = new Set<string>()
      for (const g of unitGroups) {
        for (const u of g.units) visible.add(u.unit)
      }
      const next = prev.filter((u) => visible.has(u))
      return next.length === prev.length ? prev : next
    })
  }, [unitGroups])

  const wrongQuestionIds = React.useMemo(() => {
    const set = new Set<string>()
    for (const a of attempts) {
      if (!a.correct) set.add(a.questionId)
    }
    return set
  }, [attempts])

  const bookmarkedIds = React.useMemo(
    () => new Set(bookmarks.keys()),
    [bookmarks]
  )

  const filteredQuestions = React.useMemo(() => {
    return questions.filter((q) => {
      if (subjects.length && !subjects.includes(q.subject)) return false
      if (grades.length && !grades.includes(q.grade)) return false
      if (units.length && !units.includes(q.unit)) return false
      if (difficulties.length && !difficulties.includes(q.difficulty_level))
        return false
      if (
        bloomLevels.length &&
        q.bloom_level &&
        !bloomLevels.includes(q.bloom_level)
      )
        return false
      if (mcqTypes.length && !mcqTypes.includes(q.mcq_type)) return false
      if (wrongOnly && !wrongQuestionIds.has(q.question_id)) return false
      if (bookmarkedOnly && !bookmarkedIds.has(q.question_id)) return false
      return true
    })
  }, [
    questions,
    subjects,
    grades,
    units,
    difficulties,
    bloomLevels,
    mcqTypes,
    wrongOnly,
    bookmarkedOnly,
    wrongQuestionIds,
    bookmarkedIds,
  ])

  const filteredBreakdown = React.useMemo(() => {
    const counts: Record<string, number> = {}
    for (const q of filteredQuestions) {
      counts[q.subject] = (counts[q.subject] || 0) + 1
    }
    return counts
  }, [filteredQuestions])

  const matchCount = filteredQuestions.length
  const willInclude =
    questionCount === 'all' ? matchCount : Math.min(matchCount, questionCount)

  // ===== Handlers =====

  const toggleSubject = (s: string) => {
    setSubjects((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    )
  }
  const toggleGrade = (g: string) => {
    setGrades((prev) =>
      prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]
    )
  }
  const toggleUnit = (u: string) => {
    setUnits((prev) =>
      prev.includes(u) ? prev.filter((x) => x !== u) : [...prev, u]
    )
  }
  const toggleDifficulty = (d: Difficulty) => {
    setDifficulties((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
    )
  }
  const toggleBloom = (b: BloomLevel) => {
    setBloomLevels((prev) =>
      prev.includes(b) ? prev.filter((x) => x !== b) : [...prev, b]
    )
  }
  const toggleMcq = (m: McqType) => {
    setMcqTypes((prev) =>
      prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
    )
  }

  const isGroupFullySelected = (group: UnitGroup) =>
    group.units.length > 0 && group.units.every((u) => units.includes(u.unit))

  const selectAllUnitsInGroup = (group: UnitGroup, select: boolean) => {
    setUnits((prev) => {
      const set = new Set(prev)
      for (const u of group.units) {
        if (select) set.add(u.unit)
        else set.delete(u.unit)
      }
      return Array.from(set)
    })
  }

  const savePreset = () => {
    const name = presetName.trim()
    if (!name) {
      toast.error('Please enter a preset name')
      return
    }
    const newPreset: Preset = {
      name,
      config: {
        subjects,
        grades,
        units,
        difficulties,
        bloomLevels,
        mcqTypes,
        questionCount,
        timerOn,
        timeLimitMin,
        randomOrder,
        wrongOnly,
        bookmarkedOnly,
      },
    }
    const next = [...presets.filter((p) => p.name !== name), newPreset]
    setPresets(next)
    savePresetsToStorage(next)
    setPresetName('')
    toast.success(`Preset "${name}" saved`)
  }

  const loadPreset = (p: Preset) => {
    const c = p.config
    setSubjects(c.subjects ?? [])
    setGrades(c.grades ?? [])
    setUnits(c.units ?? [])
    setDifficulties(c.difficulties ?? ['easy', 'medium', 'hard'])
    setBloomLevels(c.bloomLevels ?? [])
    setMcqTypes(c.mcqTypes ?? [])
    setQuestionCount(c.questionCount ?? 20)
    setTimerOn(c.timerOn ?? false)
    setTimeLimitMin(c.timeLimitMin ?? 30)
    setRandomOrder(c.randomOrder ?? true)
    setWrongOnly(c.wrongOnly ?? false)
    setBookmarkedOnly(c.bookmarkedOnly ?? false)
    toast.success(`Preset "${p.name}" loaded`)
  }

  const deletePreset = (name: string) => {
    const next = presets.filter((p) => p.name !== name)
    setPresets(next)
    savePresetsToStorage(next)
    toast.success(`Preset "${name}" deleted`)
  }

  const startSession = () => {
    if (matchCount === 0) return
    let ids = filteredQuestions.map((q) => q.question_id)
    if (questionCount !== 'all') {
      ids = ids.slice(0, questionCount)
    }
    const config: PracticeSessionConfig = {
      questionIds: ids,
      title: 'Custom Session',
      shuffle: randomOrder,
      timeLimitMin: timerOn ? (timeLimitMin === 0 ? null : timeLimitMin) : null,
      source: 'custom',
    }
    startPractice(config)
  }

  return (
    <div className="min-h-screen bg-background animate-fade-in">
      <div className="mx-auto max-w-6xl px-4 py-6 pb-28 sm:px-6 lg:py-8 lg:pb-8">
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
              <Sparkles className="size-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Build Custom Practice Session
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Pick subjects, grades, and units to focus your study. The live
                preview shows how many questions match.
              </p>
            </div>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Filters column */}
          <div className="space-y-6 lg:col-span-2">
            {/* Subjects */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Layers className="size-5 text-primary" aria-hidden />
                  Subjects
                </CardTitle>
                <CardDescription>
                  Choose one or more subjects to practice.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {availableSubjects.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-muted-foreground/30 bg-muted/30 p-6 text-center text-sm text-muted-foreground">
                    No subjects available. Please upload a dataset first.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {availableSubjects.map((s) => {
                      const Icon = s.icon
                      const active = subjects.includes(s.name)
                      const count = subjectCounts[s.name] || 0
                      return (
                        <button
                          key={s.name}
                          type="button"
                          onClick={() => toggleSubject(s.name)}
                          aria-pressed={active}
                          className={`relative flex min-h-[88px] flex-col items-start justify-between gap-2 rounded-xl border-2 p-3 text-left transition-all ${
                            active
                              ? 'border-primary bg-primary/5 shadow-sm'
                              : 'border-border hover:border-primary/40 hover:bg-muted/50'
                          }`}
                        >
                          <div
                            className={`grid size-9 place-items-center rounded-lg ${s.bg} ${s.tint}`}
                          >
                            <Icon className="size-5" aria-hidden />
                          </div>
                          <div>
                            <div className="text-sm font-semibold">
                              {s.name}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {count} questions
                            </div>
                          </div>
                          {active && (
                            <div className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
                              <Check className="size-3.5" aria-hidden />
                            </div>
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
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <GraduationCap className="size-5 text-secondary" aria-hidden />
                  Grades
                </CardTitle>
                <CardDescription>
                  Pick one or more grade levels.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {GRADES.map((g) => {
                    const exists = availableGrades.includes(g)
                    const active = grades.includes(g)
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => exists && toggleGrade(g)}
                        disabled={!exists}
                        aria-pressed={active}
                        className={`flex min-h-[56px] items-center gap-3 rounded-lg border-2 p-3 text-sm transition-all ${
                          active
                            ? 'border-secondary bg-secondary/5'
                            : 'border-border hover:border-secondary/40'
                        } ${!exists ? 'cursor-not-allowed opacity-40' : ''}`}
                      >
                        <div
                          className={`grid size-6 place-items-center rounded ${
                            active
                              ? 'bg-secondary text-secondary-foreground'
                              : 'border-2 border-muted-foreground/30'
                          }`}
                        >
                          {active && <Check className="size-4" aria-hidden />}
                        </div>
                        <span className="font-medium">Grade {g}</span>
                      </button>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Units */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BookOpen
                    className="size-5 text-accent-foreground"
                    aria-hidden
                  />
                  Units
                  {units.length > 0 && (
                    <Badge variant="secondary" className="ml-1">
                      {units.length} selected
                    </Badge>
                  )}
                </CardTitle>
                <CardDescription>
                  {subjects.length === 0
                    ? 'Select a subject first to see available units.'
                    : 'Optionally narrow to specific units. Leave empty to include all.'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {subjects.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-muted-foreground/30 bg-muted/30 p-6 text-center text-sm text-muted-foreground">
                    <BookOpen
                      className="mx-auto mb-2 size-6 opacity-40"
                      aria-hidden
                    />
                    Select a subject first to see available units.
                  </div>
                ) : unitGroups.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-muted-foreground/30 bg-muted/30 p-6 text-center text-sm text-muted-foreground">
                    No units match the selected grades. Try expanding your grade
                    selection.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {unitGroups.map((group) => {
                      const groupKey = `${group.subject}-${group.grade}`
                      const fullySelected = isGroupFullySelected(group)
                      return (
                        <div
                          key={groupKey}
                          className="overflow-hidden rounded-lg border border-border bg-card"
                        >
                          <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/30 px-3 py-2">
                            <div className="flex items-center gap-2 text-sm font-medium">
                              <span>{group.subject}</span>
                              <ChevronRight
                                className="size-3 text-muted-foreground"
                                aria-hidden
                              />
                              <span className="text-muted-foreground">
                                Grade {group.grade}
                              </span>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                selectAllUnitsInGroup(group, !fullySelected)
                              }
                              className="h-9 min-w-[72px]"
                            >
                              {fullySelected ? 'Clear all' : 'Select all'}
                            </Button>
                          </div>
                          <div className="grid gap-2 p-3 sm:grid-cols-2">
                            {group.units.map((u) => {
                              const active = units.includes(u.unit)
                              return (
                                <label
                                  key={u.unit}
                                  className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm transition-all hover:bg-accent/40 ${
                                    active
                                      ? 'border-primary/40 bg-primary/5'
                                      : 'border-border'
                                  }`}
                                >
                                  <Checkbox
                                    checked={active}
                                    onCheckedChange={() => toggleUnit(u.unit)}
                                  />
                                  <span className="flex-1 truncate">
                                    {u.unit}
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="text-xs tabular-nums"
                                  >
                                    {u.count}
                                  </Badge>
                                </label>
                              )
                            })}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Difficulty */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Gauge className="size-5 text-primary" aria-hidden />
                  Difficulty
                </CardTitle>
                <CardDescription>
                  Defaults to all. Toggle to narrow down.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-3">
                  {DIFFICULTIES.map((d) => {
                    const active = difficulties.includes(d)
                    const dot =
                      d === 'easy'
                        ? 'bg-emerald-500'
                        : d === 'medium'
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => toggleDifficulty(d)}
                        aria-pressed={active}
                        className={`flex h-11 items-center justify-center gap-2 rounded-lg border-2 px-3 text-sm font-medium capitalize transition-all ${
                          active
                            ? 'border-primary bg-primary/5 text-primary'
                            : 'border-border text-muted-foreground hover:bg-muted/50'
                        }`}
                      >
                        <span
                          className={`size-2 rounded-full ${dot}`}
                          aria-hidden
                        />
                        {d}
                      </button>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Bloom Levels (collapsible) */}
            <Collapsible open={bloomOpen} onOpenChange={setBloomOpen}>
              <Card>
                <CardHeader>
                  <CollapsibleTrigger asChild>
                    <button
                      className="flex w-full items-center justify-between gap-2 text-left"
                      aria-expanded={bloomOpen}
                    >
                      <div className="flex flex-col gap-1">
                        <CardTitle className="flex items-center gap-2">
                          <BrainCircuit
                            className="size-5 text-secondary"
                            aria-hidden
                          />
                          Bloom Levels
                          {bloomLevels.length > 0 && (
                            <Badge variant="secondary" className="ml-1">
                              {bloomLevels.length}
                            </Badge>
                          )}
                        </CardTitle>
                        <CardDescription>
                          Filter by cognitive complexity (optional).
                        </CardDescription>
                      </div>
                      <ChevronDown
                        className={`size-5 shrink-0 text-muted-foreground transition-transform ${
                          bloomOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden
                      />
                    </button>
                  </CollapsibleTrigger>
                </CardHeader>
                <CollapsibleContent>
                  <CardContent>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {BLOOM_LEVELS.map((b) => {
                        const active = bloomLevels.includes(b)
                        return (
                          <label
                            key={b}
                            className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm transition-all hover:bg-accent/40 ${
                              active
                                ? 'border-secondary/40 bg-secondary/5'
                                : 'border-border'
                            }`}
                          >
                            <Checkbox
                              checked={active}
                              onCheckedChange={() => toggleBloom(b)}
                            />
                            <span>{b}</span>
                          </label>
                        )
                      })}
                    </div>
                  </CardContent>
                </CollapsibleContent>
              </Card>
            </Collapsible>

            {/* MCQ Types (collapsible) */}
            <Collapsible open={mcqOpen} onOpenChange={setMcqOpen}>
              <Card>
                <CardHeader>
                  <CollapsibleTrigger asChild>
                    <button
                      className="flex w-full items-center justify-between gap-2 text-left"
                      aria-expanded={mcqOpen}
                    >
                      <div className="flex flex-col gap-1">
                        <CardTitle className="flex items-center gap-2">
                          <Tags
                            className="size-5 text-accent-foreground"
                            aria-hidden
                          />
                          MCQ Types
                          {mcqTypes.length > 0 && (
                            <Badge variant="secondary" className="ml-1">
                              {mcqTypes.length}
                            </Badge>
                          )}
                        </CardTitle>
                        <CardDescription>
                          Filter by question format (optional).
                        </CardDescription>
                      </div>
                      <ChevronDown
                        className={`size-5 shrink-0 text-muted-foreground transition-transform ${
                          mcqOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden
                      />
                    </button>
                  </CollapsibleTrigger>
                </CardHeader>
                <CollapsibleContent>
                  <CardContent>
                    <div className="scrollbar-thin grid max-h-96 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                      {(Object.keys(MCQ_TYPES) as McqType[]).map((m) => {
                        const info = MCQ_TYPES[m]
                        const active = mcqTypes.includes(m)
                        return (
                          <label
                            key={m}
                            className={`flex min-h-[44px] cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-sm transition-all hover:bg-accent/40 ${
                              active
                                ? 'border-accent-foreground/40 bg-accent/30'
                                : 'border-border'
                            }`}
                          >
                            <Checkbox
                              checked={active}
                              onCheckedChange={() => toggleMcq(m)}
                              className="mt-0.5"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <Badge
                                  variant="outline"
                                  className="font-mono text-xs"
                                >
                                  {m}
                                </Badge>
                                <span className="truncate font-medium">
                                  {info.format}
                                </span>
                              </div>
                              <div className="mt-0.5 truncate text-xs text-muted-foreground">
                                {info.description}
                              </div>
                            </div>
                          </label>
                        )
                      })}
                    </div>
                  </CardContent>
                </CollapsibleContent>
              </Card>
            </Collapsible>

            {/* Question Count */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Hash className="size-5 text-primary" aria-hidden />
                  Number of Questions
                </CardTitle>
                <CardDescription>
                  How many questions to include in this session.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {COUNT_OPTIONS.map((c) => {
                    const active = questionCount === c
                    const label = c === 'all' ? 'All matching' : String(c)
                    return (
                      <button
                        key={String(c)}
                        type="button"
                        onClick={() => setQuestionCount(c)}
                        aria-pressed={active}
                        className={`min-h-[44px] min-w-[64px] rounded-lg border-2 px-4 text-sm font-medium transition-all ${
                          active
                            ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                            : 'border-border hover:bg-muted/50'
                        }`}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Options */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <SlidersHorizontal
                    className="size-5 text-secondary"
                    aria-hidden
                  />
                  Session Options
                </CardTitle>
                <CardDescription>
                  Tune the practice experience.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Timer */}
                <div className="space-y-3 rounded-lg border border-border p-3">
                  <div className="flex items-center justify-between gap-3">
                    <Label htmlFor="timer-switch" className="cursor-pointer">
                      <span className="flex items-center gap-2">
                        <Clock
                          className="size-4 text-muted-foreground"
                          aria-hidden
                        />
                        Timer
                      </span>
                    </Label>
                    <Switch
                      id="timer-switch"
                      checked={timerOn}
                      onCheckedChange={setTimerOn}
                    />
                  </div>
                  {timerOn && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {TIME_OPTIONS.map((t) => (
                        <button
                          key={t.value}
                          type="button"
                          onClick={() => setTimeLimitMin(t.value)}
                          aria-pressed={timeLimitMin === t.value}
                          className={`min-h-[40px] rounded-md border-2 px-3 text-sm font-medium transition-all ${
                            timeLimitMin === t.value
                              ? 'border-primary bg-primary/10 text-primary'
                              : 'border-border hover:bg-muted/50'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <Separator />
                {/* Random order */}
                <div className="flex items-center justify-between gap-3">
                  <Label
                    htmlFor="random-switch"
                    className="cursor-pointer items-start"
                  >
                    <div>
                      <span className="flex items-center gap-2">
                        <Shuffle
                          className="size-4 text-muted-foreground"
                          aria-hidden
                        />
                        Random order
                      </span>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Shuffle the question order in this session.
                      </p>
                    </div>
                  </Label>
                  <Switch
                    id="random-switch"
                    checked={randomOrder}
                    onCheckedChange={setRandomOrder}
                  />
                </div>
                <Separator />
                {/* Wrong only */}
                <div className="flex items-center justify-between gap-3">
                  <Label
                    htmlFor="wrong-switch"
                    className="cursor-pointer items-start"
                  >
                    <div>
                      <span className="flex items-center gap-2">
                        <AlertCircle
                          className="size-4 text-rose-500"
                          aria-hidden
                        />
                        Only questions I got wrong before
                      </span>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Focus on past mistakes. {wrongQuestionIds.size}{' '}
                        available.
                      </p>
                    </div>
                  </Label>
                  <Switch
                    id="wrong-switch"
                    checked={wrongOnly}
                    onCheckedChange={setWrongOnly}
                  />
                </div>
                <Separator />
                {/* Bookmarks only */}
                <div className="flex items-center justify-between gap-3">
                  <Label
                    htmlFor="bookmark-switch"
                    className="cursor-pointer items-start"
                  >
                    <div>
                      <span className="flex items-center gap-2">
                        <Bookmark
                          className="size-4 text-amber-500"
                          aria-hidden
                        />
                        Only bookmarked questions
                      </span>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Limit to your bookmarked questions.{' '}
                        {bookmarkedIds.size} available.
                      </p>
                    </div>
                  </Label>
                  <Switch
                    id="bookmark-switch"
                    checked={bookmarkedOnly}
                    onCheckedChange={setBookmarkedOnly}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right column: live preview + presets (sticky on desktop) */}
          <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
            <Card className="border-primary/20">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="size-5 text-primary" aria-hidden />
                  Live Preview
                </CardTitle>
                <CardDescription>
                  Updates as you change filters.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="text-4xl font-bold tabular-nums text-primary">
                    {matchCount}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {matchCount === 1 ? 'question matches' : 'questions match'}{' '}
                    your filters
                  </div>
                </div>

                {matchCount === 0 ? (
                  <div className="rounded-lg border border-dashed border-rose-300 bg-rose-500/5 p-3 text-sm text-rose-700 dark:text-rose-300">
                    <AlertCircle
                      className="mb-1 inline size-4"
                      aria-hidden
                    />{' '}
                    No questions match your filters. Try expanding your
                    selection.
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        By subject
                      </div>
                      <div className="space-y-1.5">
                        {availableSubjects.map((s) => {
                          const c = filteredBreakdown[s.name] || 0
                          if (c === 0) return null
                          return (
                            <div
                              key={s.name}
                              className="flex items-center justify-between text-sm"
                            >
                              <span className="flex items-center gap-2">
                                <s.icon
                                  className={`size-3.5 ${s.tint}`}
                                  aria-hidden
                                />
                                {s.name}
                              </span>
                              <Badge
                                variant="secondary"
                                className="tabular-nums"
                              >
                                {c}
                              </Badge>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                    <div className="rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                      Session will include{' '}
                      <span className="font-semibold text-foreground">
                        {willInclude}
                      </span>{' '}
                      {willInclude === 1 ? 'question' : 'questions'}
                      {questionCount !== 'all' && matchCount > questionCount
                        ? ` (out of ${matchCount} matches)`
                        : ''}
                      .
                    </div>
                    {timerOn && timeLimitMin > 0 && (
                      <div className="flex items-center gap-2 rounded-md bg-accent/30 px-3 py-2 text-xs">
                        <Clock className="size-3.5" aria-hidden />
                        <span>{timeLimitMin} min time limit</span>
                      </div>
                    )}
                  </>
                )}

                <Button
                  size="lg"
                  className="h-12 w-full text-base"
                  disabled={matchCount === 0}
                  onClick={startSession}
                >
                  <Play className="size-5" aria-hidden />
                  Start Session
                </Button>
              </CardContent>
            </Card>

            {/* Presets */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Save className="size-5 text-secondary" aria-hidden />
                  Presets
                </CardTitle>
                <CardDescription>
                  Save or load filter combinations.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-2">
                  <Input
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    placeholder="Preset name..."
                    className="h-11"
                    maxLength={40}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        savePreset()
                      }
                    }}
                  />
                  <Button
                    onClick={savePreset}
                    className="h-11 px-4"
                    disabled={!presetName.trim()}
                  >
                    <Save className="size-4" aria-hidden />
                    Save
                  </Button>
                </div>

                {presets.length === 0 ? (
                  <div className="rounded-md border border-dashed border-muted-foreground/30 bg-muted/30 p-3 text-center text-xs text-muted-foreground">
                    No saved presets yet.
                  </div>
                ) : (
                  <div className="scrollbar-thin max-h-72 space-y-2 overflow-y-auto">
                    {presets.map((p) => (
                      <div
                        key={p.name}
                        className="flex items-center gap-2 rounded-md border border-border p-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">
                            {p.name}
                          </div>
                          <div className="truncate text-xs text-muted-foreground">
                            {p.config.subjects.length
                              ? p.config.subjects.join(', ')
                              : 'All subjects'}
                            {' · '}
                            {p.config.questionCount === 'all'
                              ? 'All'
                              : p.config.questionCount}{' '}
                            Q
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-9"
                          onClick={() => loadPreset(p)}
                          aria-label={`Load preset ${p.name}`}
                        >
                          <FolderOpen className="size-3.5" aria-hidden />
                          Load
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-11 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => deletePreset(p.name)}
                          aria-label={`Delete preset ${p.name}`}
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Sticky mobile bottom bar — Start session */}
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 p-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <div className="flex-1">
            <div className="text-sm font-semibold">
              {matchCount} {matchCount === 1 ? 'question' : 'questions'}
            </div>
            <div className="text-xs text-muted-foreground">
              {willInclude === matchCount
                ? 'ready to start'
                : `${willInclude} will be included`}
            </div>
          </div>
          <Button
            size="lg"
            className="h-12 px-6"
            disabled={matchCount === 0}
            onClick={startSession}
          >
            <Play className="size-4" aria-hidden />
            Start
          </Button>
        </div>
      </div>
    </div>
  )
}
