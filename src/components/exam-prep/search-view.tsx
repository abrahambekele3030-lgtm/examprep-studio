'use client'

import * as React from 'react'
import { useAppStore } from '@/lib/store'
import type { AppState } from '@/lib/store'
import {
  MCQ_TYPES,
  type Question,
  type Difficulty,
  type BloomLevel,
  type McqType,
} from '@/lib/types'
import { MathText } from '@/components/exam-prep/math'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from '@/components/ui/sheet'
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/components/ui/collapsible'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Search,
  X,
  ChevronDown,
  ChevronRight,
  SlidersHorizontal,
  BookOpen,
  GraduationCap,
  Gauge,
  Brain,
  ListChecks,
  Layers,
  Bookmark,
  Sparkles,
  SearchX,
  Compass,
  ArrowRight,
  RotateCcw,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// ===== Constants =====

const BLOOM_LEVELS: BloomLevel[] = [
  'Remember',
  'Understand',
  'Apply',
  'Analyse',
  'Evaluate',
  'Create',
]
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard']
const PAGE_SIZE = 20
const MAX_PREVIEW_CHARS = 280
const DEBOUNCE_MS = 300

type SortKey = 'relevance' | 'newest' | 'difficulty' | 'subject'

// ===== Helpers =====

/** Build a single lowercased searchable string from a question's text fields. */
function buildSearchableText(q: Question): string {
  const parts: string[] = [
    q.question || '',
    q.question_id || '',
    q.section || '',
    q.subsection || '',
  ]
  if (q.explanation) parts.push(q.explanation)
  if (q.hint) parts.push(q.hint)
  const et = q.explanations_tiered
  if (et) {
    if (et.definition) parts.push(et.definition)
    if (et.concept_summary) parts.push(et.concept_summary)
    if (et.beginner) parts.push(et.beginner)
    if (et.intermediate) parts.push(et.intermediate)
    if (et.advanced) parts.push(et.advanced)
    if (et.glossary_entry) {
      if (et.glossary_entry.term) parts.push(et.glossary_entry.term)
      if (et.glossary_entry.definition) parts.push(et.glossary_entry.definition)
    }
  }
  const pm = q.publishing_metadata
  if (pm) {
    if (pm.glossary_term) parts.push(pm.glossary_term)
    if (pm.glossary_definition) parts.push(pm.glossary_definition)
  }
  return parts.join(' \u0001 ').toLowerCase()
}

function toggleInArray<T>(arr: T[], value: T): T[] {
  return arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value]
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Truncate text to ~max chars, trying not to split math delimiters. */
function safeTruncate(text: string, max = MAX_PREVIEW_CHARS): string {
  if (text.length <= max) return text
  let cut = text.slice(0, max)
  const pairs: [string, string][] = [
    ['\\(', '\\)'],
    ['\\[', '\\]'],
    ['$$', '$$'],
  ]
  for (const [open, close] of pairs) {
    const lastOpen = cut.lastIndexOf(open)
    if (lastOpen !== -1 && !cut.slice(lastOpen + open.length).includes(close)) {
      const fullAfter = text.slice(lastOpen + open.length)
      const closeIdx = fullAfter.indexOf(close)
      if (closeIdx !== -1 && closeIdx < max) {
        cut = text.slice(0, lastOpen + open.length + closeIdx + close.length)
      } else {
        cut = cut.slice(0, lastOpen)
      }
    }
  }
  // Handle unclosed single-$ inline math
  const stripped = cut.replace(/\$\$/g, '')
  if ((stripped.match(/\$/g) || []).length % 2 === 1) {
    const lastDollar = cut.lastIndexOf('$')
    if (lastDollar > 0 && cut[lastDollar - 1] !== '$') {
      const fullAfter = text.slice(lastDollar + 1)
      const closeIdx = fullAfter.indexOf('$')
      if (closeIdx !== -1 && closeIdx < max) {
        cut = text.slice(0, lastDollar + 1 + closeIdx + 1)
      } else {
        cut = cut.slice(0, lastDollar)
      }
    }
  }
  return cut.trimEnd() + (text.length > cut.length ? '…' : '')
}

/** Strip LaTeX delimiters so a snippet can be shown as plain text with <mark> highlights. */
function stripLatex(s: string): string {
  return s
    .replace(/\$\$([^$]+)\$\$/g, ' $1 ')
    .replace(/\\\[([^\]]+)\\\]/g, ' $1 ')
    .replace(/\\\(([^)]+)\\\)/g, ' $1 ')
    .replace(/\$([^$]+)\$/g, ' $1 ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Render plain text with matched query substring wrapped in <mark>. */
function HighlightedText({ text, query }: { text: string; query: string }) {
  const q = query.trim()
  if (!q) return <>{text}</>
  const lowerText = text.toLowerCase()
  const lowerQuery = q.toLowerCase()
  const out: React.ReactNode[] = []
  let i = 0
  let key = 0
  while (i < text.length) {
    const idx = lowerText.indexOf(lowerQuery, i)
    if (idx === -1) {
      out.push(<React.Fragment key={key++}>{text.slice(i)}</React.Fragment>)
      break
    }
    if (idx > i) {
      out.push(<React.Fragment key={key++}>{text.slice(i, idx)}</React.Fragment>)
    }
    out.push(
      <mark
        key={key++}
        className="bg-warning/40 text-foreground rounded px-0.5 font-semibold"
      >
        {text.slice(idx, idx + q.length)}
      </mark>
    )
    i = idx + q.length
    if (key > 80) {
      out.push(<React.Fragment key={key++}>{text.slice(i)}</React.Fragment>)
      break
    }
  }
  return <>{out}</>
}

/** Find the first field that matches the query and return a snippet around the match. */
function getMatchContext(
  question: Question,
  query: string
): { field: string; snippet: string } | null {
  const q = query.trim().toLowerCase()
  if (!q) return null
  const fields: { field: string; text: string }[] = [
    { field: 'Question', text: question.question || '' },
    { field: 'Explanation', text: question.explanation || '' },
    { field: 'Hint', text: question.hint || '' },
  ]
  const et = question.explanations_tiered
  if (et) {
    if (et.definition) fields.push({ field: 'Definition', text: et.definition })
    if (et.concept_summary)
      fields.push({ field: 'Concept Summary', text: et.concept_summary })
    if (et.beginner) fields.push({ field: 'Beginner', text: et.beginner })
    if (et.intermediate)
      fields.push({ field: 'Intermediate', text: et.intermediate })
    if (et.advanced) fields.push({ field: 'Advanced', text: et.advanced })
    if (et.glossary_entry) {
      if (et.glossary_entry.term)
        fields.push({ field: 'Glossary Term', text: et.glossary_entry.term })
      if (et.glossary_entry.definition)
        fields.push({
          field: 'Glossary Definition',
          text: et.glossary_entry.definition,
        })
    }
  }
  const pm = question.publishing_metadata
  if (pm) {
    if (pm.glossary_term)
      fields.push({ field: 'Glossary Term', text: pm.glossary_term })
    if (pm.glossary_definition)
      fields.push({
        field: 'Glossary Definition',
        text: pm.glossary_definition,
      })
  }
  for (const f of fields) {
    if (!f.text) continue
    const idx = f.text.toLowerCase().indexOf(q)
    if (idx !== -1) {
      const radius = 60
      const start = Math.max(0, idx - radius)
      const end = Math.min(f.text.length, idx + q.length + radius)
      const prefix = start > 0 ? '… ' : ''
      const suffix = end < f.text.length ? ' …' : ''
      const snippet = prefix + stripLatex(f.text.slice(start, end)) + suffix
      return { field: f.field, snippet }
    }
  }
  return null
}

// ===== Facet Section =====

interface FacetItem {
  value: string
  label: string
  count: number
}

interface FacetSectionProps {
  title: string
  icon: React.ReactNode
  items: FacetItem[]
  selected: string[]
  onToggle: (value: string) => void
  defaultOpen?: boolean
}

function FacetSection({
  title,
  icon,
  items,
  selected,
  onToggle,
  defaultOpen = true,
}: FacetSectionProps) {
  const [open, setOpen] = React.useState(defaultOpen)
  if (items.length === 0 && selected.length === 0) return null
  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="border-b border-border/60 last:border-0"
    >
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center justify-between py-3 text-sm font-medium min-h-[44px] hover:text-primary transition-colors"
        >
          <span className="flex items-center gap-2">
            <span className="text-muted-foreground">{icon}</span>
            {title}
            {selected.length > 0 && (
              <Badge
                variant="secondary"
                className="h-5 px-1.5 text-[10px] tabular-nums"
              >
                {selected.length}
              </Badge>
            )}
          </span>
          <ChevronDown
            className={cn(
              'size-4 text-muted-foreground transition-transform',
              open && 'rotate-180'
            )}
          />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="pb-2 space-y-0.5 max-h-64 overflow-y-auto scrollbar-thin">
          {items.length === 0 ? (
            <p className="text-xs text-muted-foreground italic px-2 py-1">
              No options
            </p>
          ) : (
            items.map((item) => {
              const checked = selected.includes(item.value)
              return (
                <label
                  key={item.value}
                  className={cn(
                    'flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-accent/60 transition-colors min-h-[36px]',
                    checked && 'bg-accent/40'
                  )}
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={() => onToggle(item.value)}
                    aria-label={`${checked ? 'Remove' : 'Add'} filter ${item.label}`}
                  />
                  <span className="flex-1 truncate">{item.label}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {item.count}
                  </span>
                </label>
              )
            })
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

// ===== Facet Panel (shared between desktop sidebar & mobile sheet) =====

interface FacetCounts {
  subjects: Map<string, number>
  grades: Map<string, number>
  difficulties: Map<Difficulty, number>
  bloom: Map<BloomLevel, number>
  mcqTypes: Map<McqType, number>
  units: Map<string, number>
}

interface FacetPanelProps {
  filters: AppState['searchFilters']
  facetCounts: FacetCounts
  onToggle: {
    subjects: (v: string) => void
    grades: (v: string) => void
    difficulties: (v: Difficulty) => void
    bloomLevels: (v: BloomLevel) => void
    mcqTypes: (v: McqType) => void
    units: (v: string) => void
  }
  onClear: () => void
}

function naturalUnitSort(a: string, b: string): number {
  const an = parseInt(a.replace(/[^0-9]/g, ''), 10) || 0
  const bn = parseInt(b.replace(/[^0-9]/g, ''), 10) || 0
  if (an !== bn) return an - bn
  return a.localeCompare(b)
}

function FacetPanel({
  filters,
  facetCounts,
  onToggle,
  onClear,
}: FacetPanelProps) {
  const subjectItems: FacetItem[] = Array.from(facetCounts.subjects.entries())
    .map(([value, count]) => ({ value, label: value, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
  const gradeItems: FacetItem[] = Array.from(facetCounts.grades.entries())
    .map(([value, count]) => ({ value, label: `Grade ${value}`, count }))
    .sort((a, b) =>
      a.value.localeCompare(b.value, undefined, { numeric: true })
    )
  const difficultyItems: FacetItem[] = DIFFICULTIES.filter((d) =>
    facetCounts.difficulties.has(d)
  ).map((d) => ({
    value: d,
    label: capitalize(d),
    count: facetCounts.difficulties.get(d) || 0,
  }))
  const bloomItems: FacetItem[] = BLOOM_LEVELS.filter((b) =>
    facetCounts.bloom.has(b)
  ).map((b) => ({ value: b, label: b, count: facetCounts.bloom.get(b) || 0 }))
  const mcqItems: FacetItem[] = (Object.keys(MCQ_TYPES) as McqType[])
    .filter((c) => facetCounts.mcqTypes.has(c))
    .map((c) => ({
      value: c,
      label: `${c} — ${MCQ_TYPES[c].format}`,
      count: facetCounts.mcqTypes.get(c) || 0,
    }))
  const unitItems: FacetItem[] = Array.from(facetCounts.units.entries())
    .map(([value, count]) => ({ value, label: value, count }))
    .sort((a, b) => naturalUnitSort(a.value, b.value))

  const totalActive =
    filters.subjects.length +
    filters.grades.length +
    filters.difficulties.length +
    filters.bloomLevels.length +
    filters.mcqTypes.length +
    filters.units.length

  return (
    <div className="space-y-0">
      <div className="flex items-center justify-between pb-2 mb-1 border-b border-border">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="size-4 text-primary" />
          <h3 className="text-sm font-semibold">Filters</h3>
          {totalActive > 0 && (
            <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
              {totalActive}
            </Badge>
          )}
        </div>
        {totalActive > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onClear}
            className="h-8 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
          >
            <RotateCcw className="size-3" />
            Clear all
          </Button>
        )}
      </div>
      <FacetSection
        title="Subject"
        icon={<BookOpen className="size-4" />}
        items={subjectItems}
        selected={filters.subjects}
        onToggle={onToggle.subjects}
      />
      <FacetSection
        title="Grade"
        icon={<GraduationCap className="size-4" />}
        items={gradeItems}
        selected={filters.grades}
        onToggle={onToggle.grades}
      />
      <FacetSection
        title="Difficulty"
        icon={<Gauge className="size-4" />}
        items={difficultyItems}
        selected={filters.difficulties}
        onToggle={(v) => onToggle.difficulties(v as Difficulty)}
      />
      <FacetSection
        title="Bloom Level"
        icon={<Brain className="size-4" />}
        items={bloomItems}
        selected={filters.bloomLevels}
        onToggle={(v) => onToggle.bloomLevels(v as BloomLevel)}
      />
      <FacetSection
        title="MCQ Type"
        icon={<ListChecks className="size-4" />}
        items={mcqItems}
        selected={filters.mcqTypes}
        onToggle={(v) => onToggle.mcqTypes(v as McqType)}
      />
      <FacetSection
        title="Unit"
        icon={<Layers className="size-4" />}
        items={unitItems}
        selected={filters.units}
        onToggle={onToggle.units}
        defaultOpen={filters.subjects.length > 0}
      />
    </div>
  )
}

// ===== Result Card =====

interface ResultCardProps {
  question: Question
  query: string
  onOpen: (q: Question) => void
  isBookmarked: boolean
}

const DIFFICULTY_BADGE: Record<Difficulty, string> = {
  easy: 'border-success/30 bg-success/10 text-success',
  medium: 'border-warning/40 bg-warning/15 text-warning-foreground',
  hard: 'border-destructive/30 bg-destructive/10 text-destructive',
}

function ResultCard({ question: q, query, onOpen, isBookmarked }: ResultCardProps) {
  const previewText = safeTruncate(q.question || '', MAX_PREVIEW_CHARS)
  const matchCtx = getMatchContext(q, query)
  return (
    <Card
      className="group cursor-pointer hover:border-primary/40 hover:shadow-md transition-all p-0 overflow-hidden card-hover focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/30"
      onClick={() => onOpen(q)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpen(q)
        }
      }}
      aria-label={`Open question ${q.question_id}`}
    >
      <CardContent className="p-4 space-y-3">
        {/* Top row: ID + status icons */}
        <div className="flex items-start justify-between gap-2">
          <code className="text-[11px] text-muted-foreground font-mono truncate max-w-[60%]">
            {q.question_id}
          </code>
          <div className="flex items-center gap-1.5 shrink-0">
            {isBookmarked && (
              <span
                className="inline-flex items-center justify-center"
                aria-label="Bookmarked"
                title="Bookmarked"
              >
                <Bookmark className="size-4 text-warning fill-warning/40" />
              </span>
            )}
            <ArrowRight className="size-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
          </div>
        </div>

        {/* Question text via MathText */}
        <div className="text-sm leading-relaxed line-clamp-3 overflow-hidden">
          <MathText>{previewText}</MathText>
        </div>

        {/* Matched context (with <mark> highlight) */}
        {matchCtx && (
          <div className="text-xs bg-muted/60 border border-border/60 rounded-md p-2 leading-relaxed">
            <span className="font-semibold text-primary/80 mr-1">
              {matchCtx.field}:
            </span>
            <span className="text-muted-foreground">
              <HighlightedText text={matchCtx.snippet} query={query} />
            </span>
          </div>
        )}

        {/* Badges */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge
            variant="outline"
            className="border-primary/20 bg-primary/5 text-primary font-medium"
          >
            {q.subject}
          </Badge>
          <Badge
            variant="outline"
            className="border-secondary/20 bg-secondary/5 text-secondary"
          >
            <GraduationCap className="size-3" />
            Grade {q.grade}
          </Badge>
          <Badge
            variant="outline"
            className={cn('font-medium', DIFFICULTY_BADGE[q.difficulty_level])}
          >
            <Gauge className="size-3" />
            {capitalize(q.difficulty_level)}
          </Badge>
          {q.bloom_level && (
            <Badge
              variant="outline"
              className="border-accent bg-accent/40 text-accent-foreground"
            >
              <Brain className="size-3" />
              {q.bloom_level}
            </Badge>
          )}
          <Badge
            variant="outline"
            className="border-border bg-muted/50 text-muted-foreground"
            title={MCQ_TYPES[q.mcq_type]?.description || ''}
          >
            <ListChecks className="size-3" />
            Type {q.mcq_type}
          </Badge>
        </div>

        {/* Breadcrumb: unit > section */}
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Layers className="size-3 shrink-0" />
          <span className="truncate">{q.unit}</span>
          <ChevronRight className="size-3 shrink-0" />
          <span className="truncate">{q.section}</span>
        </div>
      </CardContent>
    </Card>
  )
}

// ===== Empty States =====

function EmptyNoQuery({ onBrowse }: { onBrowse: () => void }) {
  return (
    <Card className="border-dashed">
      <CardContent className="p-8 sm:p-12 text-center space-y-4">
        <div className="mx-auto size-16 rounded-full bg-primary/10 flex items-center justify-center">
          <Search className="size-8 text-primary" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-lg font-semibold">Search the question bank</h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            Start typing to search across questions, explanations, and glossary
            terms — or browse the catalog by subject.
          </p>
        </div>
        <Button onClick={onBrowse} variant="outline" className="min-h-[44px]">
          <Compass className="size-4" />
          Browse by subject
        </Button>
      </CardContent>
    </Card>
  )
}

function EmptyNoResults({ onClear }: { onClear: () => void }) {
  return (
    <Card className="border-dashed">
      <CardContent className="p-8 sm:p-12 text-center space-y-4">
        <div className="mx-auto size-16 rounded-full bg-muted flex items-center justify-center">
          <SearchX className="size-8 text-muted-foreground" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-lg font-semibold">No questions match</h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            No questions match your filters. Try adjusting your criteria or
            clearing all filters.
          </p>
        </div>
        <Button
          onClick={onClear}
          variant="outline"
          className="min-h-[44px] text-destructive hover:text-destructive hover:bg-destructive/10"
        >
          <RotateCcw className="size-4" />
          Clear all
        </Button>
      </CardContent>
    </Card>
  )
}

function ResultsSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <Card key={i} className="p-4 space-y-3">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <div className="flex gap-1.5">
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-14 rounded-full" />
          </div>
        </Card>
      ))}
    </div>
  )
}

// ===== Main Component =====

export function SearchView() {
  const questions = useAppStore((s) => s.questions)
  const storeSearchQuery = useAppStore((s) => s.searchQuery)
  const setSearchQuery = useAppStore((s) => s.setSearchQuery)
  const filters = useAppStore((s) => s.searchFilters)
  const setSearchFilters = useAppStore((s) => s.setSearchFilters)
  const clearSearchFilters = useAppStore((s) => s.clearSearchFilters)
  const startPractice = useAppStore((s) => s.startPractice)
  const setView = useAppStore((s) => s.setView)
  const bookmarks = useAppStore((s) => s.bookmarks)

  const inputRef = React.useRef<HTMLInputElement>(null)
  const [inputValue, setInputValue] = React.useState(storeSearchQuery)
  const [debouncedQuery, setDebouncedQuery] = React.useState(storeSearchQuery)
  const [sort, setSort] = React.useState<SortKey>('relevance')
  const [visibleCount, setVisibleCount] = React.useState(PAGE_SIZE)
  const [mobileFiltersOpen, setMobileFiltersOpen] = React.useState(false)

  // Auto-focus on mount
  React.useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // Sync local input when store query changes externally
  React.useEffect(() => {
    setInputValue(storeSearchQuery)
  }, [storeSearchQuery])

  // Debounce input → store + local debounced value
  React.useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(inputValue)
      setSearchQuery(inputValue)
    }, DEBOUNCE_MS)
    return () => clearTimeout(t)
  }, [inputValue, setSearchQuery])

  // Reset pagination whenever results change
  React.useEffect(() => {
    setVisibleCount(PAGE_SIZE)
  }, [debouncedQuery, filters])

  // Build search index (memoized)
  const searchIndex = React.useMemo(() => {
    const m = new Map<string, string>()
    for (const q of questions) {
      m.set(q.question_id, buildSearchableText(q))
    }
    return m
  }, [questions])

  const hasActiveFilters =
    filters.subjects.length > 0 ||
    filters.grades.length > 0 ||
    filters.difficulties.length > 0 ||
    filters.bloomLevels.length > 0 ||
    filters.mcqTypes.length > 0 ||
    filters.units.length > 0

  const trimmedQuery = debouncedQuery.trim().toLowerCase()
  const showResults = trimmedQuery !== '' || hasActiveFilters

  // Filtered + sorted results
  const filtered = React.useMemo(() => {
    if (!showResults) return []
    let list = questions.filter((question) => {
      if (
        filters.subjects.length &&
        !filters.subjects.includes(question.subject)
      )
        return false
      if (filters.grades.length && !filters.grades.includes(question.grade))
        return false
      if (
        filters.difficulties.length &&
        !filters.difficulties.includes(question.difficulty_level)
      )
        return false
      if (
        filters.bloomLevels.length &&
        question.bloom_level &&
        !filters.bloomLevels.includes(question.bloom_level)
      )
        return false
      if (filters.mcqTypes.length && !filters.mcqTypes.includes(question.mcq_type))
        return false
      if (filters.units.length && !filters.units.includes(question.unit))
        return false
      if (trimmedQuery) {
        const text = searchIndex.get(question.question_id) || ''
        if (!text.includes(trimmedQuery)) return false
      }
      return true
    })

    if (sort === 'newest') {
      list = list.slice().sort((a, b) =>
        (b.generation_timestamp || '').localeCompare(
          a.generation_timestamp || ''
        )
      )
    } else if (sort === 'difficulty') {
      const order: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 }
      list = list.slice().sort((a, b) => {
        const d = order[a.difficulty_level] - order[b.difficulty_level]
        if (d !== 0) return d
        return a.subject.localeCompare(b.subject)
      })
    } else if (sort === 'subject') {
      list = list
        .slice()
        .sort(
          (a, b) =>
            a.subject.localeCompare(b.subject) ||
            naturalUnitSort(a.unit, b.unit) ||
            a.question_id.localeCompare(b.question_id)
        )
    } else if (sort === 'relevance') {
      if (trimmedQuery) {
        list = list.slice().sort((a, b) => {
          const ta = searchIndex.get(a.question_id) || ''
          const tb = searchIndex.get(b.question_id) || ''
          const ca = ta.split(trimmedQuery).length
          const cb = tb.split(trimmedQuery).length
          if (cb !== ca) return cb - ca
          // Tiebreak: shorter question first (more focused)
          return a.question.length - b.question.length
        })
      } else {
        list = list
          .slice()
          .sort((a, b) =>
            a.subject.localeCompare(b.subject) ||
            naturalUnitSort(a.unit, b.unit)
          )
      }
    }
    return list
  }, [questions, filters, trimmedQuery, sort, searchIndex, showResults])

  // Facet counts (each facet excludes its own filter so users see all available values)
  const facetCounts: FacetCounts = React.useMemo(() => {
    const subjects = new Map<string, number>()
    const grades = new Map<string, number>()
    const difficulties = new Map<Difficulty, number>()
    const bloom = new Map<BloomLevel, number>()
    const mcqTypes = new Map<McqType, number>()
    const units = new Map<string, number>()

    for (const q of questions) {
      if (trimmedQuery) {
        const text = searchIndex.get(q.question_id) || ''
        if (!text.includes(trimmedQuery)) continue
      }
      const passSubject =
        !filters.subjects.length || filters.subjects.includes(q.subject)
      const passGrade =
        !filters.grades.length || filters.grades.includes(q.grade)
      const passDiff =
        !filters.difficulties.length ||
        filters.difficulties.includes(q.difficulty_level)
      const passBloom =
        !filters.bloomLevels.length ||
        (!!q.bloom_level && filters.bloomLevels.includes(q.bloom_level))
      const passMcq =
        !filters.mcqTypes.length || filters.mcqTypes.includes(q.mcq_type)
      const passUnit =
        !filters.units.length || filters.units.includes(q.unit)

      // Subject facet: exclude subject filter
      if (passGrade && passDiff && passBloom && passMcq && passUnit) {
        subjects.set(q.subject, (subjects.get(q.subject) || 0) + 1)
      }
      // Grade facet
      if (passSubject && passDiff && passBloom && passMcq && passUnit) {
        grades.set(q.grade, (grades.get(q.grade) || 0) + 1)
      }
      // Difficulty facet
      if (passSubject && passGrade && passBloom && passMcq && passUnit) {
        difficulties.set(
          q.difficulty_level,
          (difficulties.get(q.difficulty_level) || 0) + 1
        )
      }
      // Bloom facet
      if (
        passSubject &&
        passGrade &&
        passDiff &&
        passMcq &&
        passUnit &&
        q.bloom_level
      ) {
        bloom.set(
          q.bloom_level,
          (bloom.get(q.bloom_level) || 0) + 1
        )
      }
      // MCQ type facet
      if (passSubject && passGrade && passDiff && passBloom && passUnit) {
        mcqTypes.set(q.mcq_type, (mcqTypes.get(q.mcq_type) || 0) + 1)
      }
      // Unit facet: dependent on selected subjects (narrowing)
      const inSelectedSubject =
        !filters.subjects.length || filters.subjects.includes(q.subject)
      if (
        passSubject &&
        passGrade &&
        passDiff &&
        passBloom &&
        passMcq &&
        inSelectedSubject
      ) {
        units.set(q.unit, (units.get(q.unit) || 0) + 1)
      }
    }
    return { subjects, grades, difficulties, bloom, mcqTypes, units }
  }, [questions, filters, trimmedQuery, searchIndex])

  // Active filter chips
  const activeChips = React.useMemo(() => {
    const chips: { key: string; label: string; remove: () => void }[] = []
    for (const s of filters.subjects) {
      chips.push({
        key: `subject-${s}`,
        label: s,
        remove: () =>
          setSearchFilters({
            subjects: filters.subjects.filter((x) => x !== s),
          }),
      })
    }
    for (const g of filters.grades) {
      chips.push({
        key: `grade-${g}`,
        label: `Grade ${g}`,
        remove: () =>
          setSearchFilters({
            grades: filters.grades.filter((x) => x !== g),
          }),
      })
    }
    for (const d of filters.difficulties) {
      chips.push({
        key: `diff-${d}`,
        label: capitalize(d),
        remove: () =>
          setSearchFilters({
            difficulties: filters.difficulties.filter((x) => x !== d),
          }),
      })
    }
    for (const b of filters.bloomLevels) {
      chips.push({
        key: `bloom-${b}`,
        label: b,
        remove: () =>
          setSearchFilters({
            bloomLevels: filters.bloomLevels.filter((x) => x !== b),
          }),
      })
    }
    for (const m of filters.mcqTypes) {
      chips.push({
        key: `mcq-${m}`,
        label: `Type ${m}`,
        remove: () =>
          setSearchFilters({
            mcqTypes: filters.mcqTypes.filter((x) => x !== m),
          }),
      })
    }
    for (const u of filters.units) {
      chips.push({
        key: `unit-${u}`,
        label: u,
        remove: () =>
          setSearchFilters({
            units: filters.units.filter((x) => x !== u),
          }),
      })
    }
    return chips
  }, [filters, setSearchFilters])

  // Toggle handlers (type-safe)
  const onToggle = React.useMemo(
    () => ({
      subjects: (v: string) =>
        setSearchFilters({ subjects: toggleInArray(filters.subjects, v) }),
      grades: (v: string) =>
        setSearchFilters({ grades: toggleInArray(filters.grades, v) }),
      difficulties: (v: Difficulty) =>
        setSearchFilters({
          difficulties: toggleInArray(filters.difficulties, v),
        }),
      bloomLevels: (v: BloomLevel) =>
        setSearchFilters({
          bloomLevels: toggleInArray(filters.bloomLevels, v),
        }),
      mcqTypes: (v: McqType) =>
        setSearchFilters({ mcqTypes: toggleInArray(filters.mcqTypes, v) }),
      units: (v: string) =>
        setSearchFilters({ units: toggleInArray(filters.units, v) }),
    }),
    [filters, setSearchFilters]
  )

  const handleClearAll = React.useCallback(() => {
    clearSearchFilters()
    setInputValue('')
    setDebouncedQuery('')
    setSearchQuery('')
    inputRef.current?.focus()
  }, [clearSearchFilters, setSearchQuery])

  const openQuestion = React.useCallback(
    (q: Question) => {
      startPractice({
        questionIds: [q.question_id],
        title: 'Search Result',
        shuffle: false,
        timeLimitMin: null,
        source: 'custom',
      })
    },
    [startPractice]
  )

  const practiceAll = React.useCallback(() => {
    if (filtered.length === 0) return
    startPractice({
      questionIds: filtered.map((q) => q.question_id),
      title: trimmedQuery
        ? `Search: "${debouncedQuery.trim()}"`
        : 'Filtered Results',
      shuffle: false,
      timeLimitMin: null,
      source: 'custom',
    })
  }, [filtered, startPractice, trimmedQuery, debouncedQuery])

  const visibleResults = filtered.slice(0, visibleCount)
  const remaining = filtered.length - visibleResults.length
  const isLoadingData = questions.length === 0

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-in">
      {/* ===== Search header ===== */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 size-5 text-muted-foreground" />
          <Input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && inputValue) {
                e.preventDefault()
                setInputValue('')
              }
            }}
            placeholder="Search questions, explanations, glossary terms..."
            className="h-12 sm:h-14 pl-12 pr-12 text-base sm:text-lg rounded-xl bg-card shadow-sm"
            aria-label="Search questions"
            autoComplete="off"
            spellCheck={false}
          />
          {inputValue && (
            <button
              type="button"
              onClick={() => {
                setInputValue('')
                inputRef.current?.focus()
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center size-9 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
              aria-label="Clear search"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        {/* ===== Active filter chips ===== */}
        {activeChips.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none -mx-1 px-1">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.remove}
                className="inline-flex items-center gap-1 rounded-full bg-secondary/10 text-secondary border border-secondary/20 px-3 py-1.5 text-xs font-medium whitespace-nowrap min-h-[32px] hover:bg-secondary/20 transition-colors shrink-0"
              >
                {chip.label}
                <X className="size-3" />
              </button>
            ))}
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center gap-1 rounded-full text-destructive border border-destructive/20 bg-destructive/5 hover:bg-destructive/10 px-3 py-1.5 text-xs font-medium whitespace-nowrap min-h-[32px] transition-colors shrink-0"
            >
              <RotateCcw className="size-3" />
              Clear all
            </button>
          </div>
        )}

        {/* ===== Mobile filters button ===== */}
        <div className="lg:hidden">
          <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                className="w-full min-h-[44px]"
                aria-label="Open filters"
              >
                <SlidersHorizontal className="size-4" />
                Filters
                {activeChips.length > 0 && (
                  <Badge
                    variant="secondary"
                    className="ml-1 h-5 px-1.5 text-[10px]"
                  >
                    {activeChips.length}
                  </Badge>
                )}
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-[88vw] sm:max-w-md flex flex-col p-0"
            >
              <SheetHeader className="border-b border-border">
                <SheetTitle className="flex items-center gap-2">
                  <SlidersHorizontal className="size-4 text-primary" />
                  Filters
                </SheetTitle>
              </SheetHeader>
              <ScrollArea className="flex-1">
                <div className="px-4 py-2">
                  <FacetPanel
                    filters={filters}
                    facetCounts={facetCounts}
                    onToggle={onToggle}
                    onClear={handleClearAll}
                  />
                </div>
              </ScrollArea>
              <SheetFooter className="border-t border-border">
                <Button
                  onClick={() => setMobileFiltersOpen(false)}
                  className="w-full min-h-[44px]"
                >
                  Show {filtered.length} result
                  {filtered.length !== 1 ? 's' : ''}
                </Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      {/* ===== Main grid: sidebar + results ===== */}
      <div className="lg:grid lg:grid-cols-[280px_1fr] lg:gap-6">
        {/* Desktop sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto scrollbar-thin">
            <Card className="p-4">
              <FacetPanel
                filters={filters}
                facetCounts={facetCounts}
                onToggle={onToggle}
                onClear={handleClearAll}
              />
            </Card>
          </div>
        </aside>

        {/* Results section */}
        <div className="space-y-4 min-w-0">
          {/* Results header */}
          {showResults && !isLoadingData && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                <span className="font-semibold text-foreground tabular-nums">
                  {filtered.length}
                </span>{' '}
                result{filtered.length !== 1 ? 's' : ''} found
              </p>
              <div className="flex items-center gap-2">
                <Select
                  value={sort}
                  onValueChange={(v) => setSort(v as SortKey)}
                >
                  <SelectTrigger
                    size="sm"
                    className="w-[150px] min-h-[40px]"
                    aria-label="Sort results"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="relevance">Relevance</SelectItem>
                    <SelectItem value="newest">Newest</SelectItem>
                    <SelectItem value="difficulty">Difficulty</SelectItem>
                    <SelectItem value="subject">Subject</SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  onClick={practiceAll}
                  disabled={filtered.length === 0}
                  className="min-h-[40px]"
                  size="sm"
                >
                  <Sparkles className="size-4" />
                  Practice all
                </Button>
              </div>
            </div>
          )}

          {/* Results body */}
          {isLoadingData ? (
            <ResultsSkeleton />
          ) : !showResults ? (
            <EmptyNoQuery onBrowse={() => setView('browse')} />
          ) : filtered.length === 0 ? (
            <EmptyNoResults onClear={handleClearAll} />
          ) : (
            <>
              <div className="space-y-3">
                {visibleResults.map((q) => (
                  <ResultCard
                    key={q.question_id}
                    question={q}
                    query={debouncedQuery}
                    onOpen={openQuestion}
                    isBookmarked={bookmarks.has(q.question_id)}
                  />
                ))}
              </div>
              {remaining > 0 && (
                <div className="flex flex-col items-center gap-2 pt-2">
                  <Button
                    variant="outline"
                    onClick={() =>
                      setVisibleCount((c) => c + PAGE_SIZE)
                    }
                    className="w-full sm:w-auto min-h-[44px]"
                  >
                    Load {Math.min(PAGE_SIZE, remaining)} more
                    <span className="text-muted-foreground">
                      ({remaining} remaining)
                    </span>
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
