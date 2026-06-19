'use client'

import * as React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAppStore } from '@/lib/store'
import type { Question } from '@/lib/types'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import {
  ArrowLeft,
  Search,
  X,
  BookText,
  Dna,
  FlaskConical,
  Calculator,
  Atom,
  BookOpen,
  Play,
  Link2,
  FunctionSquare,
  ChevronRight,
  Library,
} from 'lucide-react'
import { MathText, MathExpr } from './math'
import { cn } from '@/lib/utils'

// ===== Types =====

interface GlossaryItem {
  term: string
  sortKey: string
  firstLetter: string
  definition: string
  exampleEquation: string | null
  relatedTerms: string[]
  subject: string
  grade: string
  unit: string
  questionId: string
}

// ===== Subject styling =====

function SubjectIcon({ subject, className }: { subject: string; className?: string }) {
  const s = subject.toLowerCase()
  if (s.includes('bio')) return <Dna className={className} />
  if (s.includes('chem')) return <FlaskConical className={className} />
  if (s.includes('math')) return <Calculator className={className} />
  if (s.includes('phys')) return <Atom className={className} />
  return <BookOpen className={className} />
}

function getSubjectBadgeClass(subject: string): string {
  const s = subject.toLowerCase()
  if (s.includes('bio')) return 'bg-success/15 text-success border-success/30'
  if (s.includes('chem')) return 'bg-warning/20 text-warning border-warning/40'
  if (s.includes('math')) return 'bg-primary/15 text-primary border-primary/30'
  if (s.includes('phys')) return 'bg-secondary/15 text-secondary border-secondary/40'
  return 'bg-muted text-foreground border-border'
}

// ===== Build glossary =====

function buildGlossary(questions: Question[]): {
  items: GlossaryItem[]
  byKey: Map<string, GlossaryItem>
} {
  const byKey = new Map<string, GlossaryItem>()
  const items: GlossaryItem[] = []

  for (const q of questions) {
    const tiered = q.explanations_tiered?.glossary_entry
    const meta = q.publishing_metadata
    let term = ''
    let definition = ''
    let exampleEquation: string | null = null
    let relatedTerms: string[] = []

    if (tiered && tiered.term && tiered.definition) {
      term = tiered.term.trim()
      definition = tiered.definition.trim()
      exampleEquation = tiered.example_equation?.trim() || null
      relatedTerms = (tiered.related_terms || []).map((t) => t.trim()).filter(Boolean)
    } else if (meta?.glossary_term && meta.glossary_definition) {
      term = meta.glossary_term.trim()
      definition = meta.glossary_definition.trim()
      relatedTerms = []
    } else {
      continue
    }

    if (!term || !definition) continue

    const sortKey = term.toLowerCase()
    const firstLetter = getFirstLetter(term)

    const existing = byKey.get(sortKey)
    if (existing) {
      // Merge related terms
      const merged = new Set([...existing.relatedTerms, ...relatedTerms])
      existing.relatedTerms = Array.from(merged)
      continue
    }

    const item: GlossaryItem = {
      term,
      sortKey,
      firstLetter,
      definition,
      exampleEquation,
      relatedTerms: Array.from(new Set(relatedTerms)),
      subject: q.subject,
      grade: q.grade,
      unit: q.unit,
      questionId: q.question_id,
    }
    byKey.set(sortKey, item)
    items.push(item)
  }

  // Sort items by sortKey
  items.sort((a, b) => a.sortKey.localeCompare(b.sortKey))

  return { items, byKey }
}

function getFirstLetter(term: string): string {
  const ch = term.trim().charAt(0).toUpperCase()
  if (ch >= 'A' && ch <= 'Z') return ch
  return '#'
}

function slugify(term: string): string {
  return term
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// ===== Main component =====

export function GlossaryView() {
  const questions = useAppStore((s) => s.questions)
  const setView = useAppStore((s) => s.setView)
  const startPractice = useAppStore((s) => s.startPractice)

  const [searchInput, setSearchInput] = React.useState('')
  const [searchQuery, setSearchQuery] = React.useState('')
  const [subjectFilter, setSubjectFilter] = React.useState<string | null>(null)

  // Build glossary once
  const { items, byKey } = React.useMemo(() => buildGlossary(questions), [questions])

  // Collect unique subjects (sorted)
  const subjects = React.useMemo(() => {
    const set = new Set<string>()
    for (const it of items) set.add(it.subject)
    return Array.from(set).sort()
  }, [items])

  // Debounce search 100ms
  React.useEffect(() => {
    const t = setTimeout(() => setSearchQuery(searchInput.trim().toLowerCase()), 100)
    return () => clearTimeout(t)
  }, [searchInput])

  // Filter
  const filtered = React.useMemo(() => {
    return items.filter((it) => {
      if (subjectFilter && it.subject !== subjectFilter) return false
      if (searchQuery) {
        if (
          !it.term.toLowerCase().includes(searchQuery) &&
          !it.definition.toLowerCase().includes(searchQuery)
        )
          return false
      }
      return true
    })
  }, [items, subjectFilter, searchQuery])

  // Group by first letter
  const grouped = React.useMemo(() => {
    const map = new Map<string, GlossaryItem[]>()
    for (const it of filtered) {
      const arr = map.get(it.firstLetter) || []
      arr.push(it)
      map.set(it.firstLetter, arr)
    }
    const keys = Array.from(map.keys()).sort((a, b) => {
      if (a === '#') return 1
      if (b === '#') return -1
      return a.localeCompare(b)
    })
    return keys.map((k) => ({ letter: k, items: map.get(k)! }))
  }, [filtered])

  // Available letters (for alphabet nav)
  const availableLetters = React.useMemo(() => {
    const set = new Set<string>()
    for (const it of items) set.add(it.firstLetter)
    return set
  }, [items])

  const allLetters = React.useMemo(() => {
    const arr: string[] = []
    for (let i = 0; i < 26; i++) arr.push(String.fromCharCode(65 + i))
    if (availableLetters.has('#')) arr.push('#')
    return arr
  }, [availableLetters])

  // Handlers
  const handleJumpToLetter = React.useCallback((letter: string) => {
    if (typeof document === 'undefined') return
    const el = document.getElementById(`glossary-letter-${letter}`)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [])

  const handleJumpToTerm = React.useCallback((term: string) => {
    if (typeof document === 'undefined') return
    const slug = slugify(term)
    const el = document.getElementById(`glossary-term-${slug}`)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el.classList.add('ring-2', 'ring-primary')
      window.setTimeout(() => {
        el.classList.remove('ring-2', 'ring-primary')
      }, 1200)
    }
  }, [])

  const handlePracticeQuestion = React.useCallback(
    (item: GlossaryItem) => {
      startPractice({
        questionIds: [item.questionId],
        title: `Practice: ${item.questionId}`,
        shuffle: false,
        timeLimitMin: null,
        source: 'custom',
      })
    },
    [startPractice],
  )

  const handleBack = React.useCallback(() => {
    setView('dashboard')
  }, [setView])

  const clearFilters = React.useCallback(() => {
    setSearchInput('')
    setSubjectFilter(null)
  }, [])

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        {/* Top bar */}
        <div className="flex items-start gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="size-11 shrink-0"
            onClick={handleBack}
            aria-label="Back"
          >
            <ArrowLeft className="size-5" />
          </Button>
          <div className="flex-1 min-w-0 space-y-1 pt-1.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
              <BookText className="size-7 text-primary" />
              Glossary
            </h1>
            <p className="text-sm text-muted-foreground">
              {items.length} {items.length === 1 ? 'term' : 'terms'} ·{' '}
              {filtered.length} shown
            </p>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search terms or definitions..."
            className="h-11 pl-10 pr-10"
            aria-label="Search glossary"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        {/* Subject filter tabs */}
        {subjects.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <SubjectPill
              active={subjectFilter === null}
              onClick={() => setSubjectFilter(null)}
            >
              All
            </SubjectPill>
            {subjects.map((s) => {
              return (
                <SubjectPill
                  key={s}
                  active={subjectFilter === s}
                  onClick={() => setSubjectFilter(s)}
                >
                  <SubjectIcon subject={s} className="size-3.5" />
                  {s}
                </SubjectPill>
              )
            })}
          </div>
        )}

        {/* Alphabet nav */}
        {items.length > 0 && (
          <div className="overflow-x-auto scrollbar-thin -mx-1 px-1">
            <div className="flex items-center gap-1 min-w-max pb-1">
              {allLetters.map((letter) => {
                const available = availableLetters.has(letter)
                return (
                  <button
                    key={letter}
                    type="button"
                    onClick={() => available && handleJumpToLetter(letter)}
                    disabled={!available}
                    className={cn(
                      'size-8 sm:size-9 shrink-0 rounded-md text-xs sm:text-sm font-semibold transition-all',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      available
                        ? 'bg-muted hover:bg-primary hover:text-primary-foreground text-foreground cursor-pointer'
                        : 'bg-muted/30 text-muted-foreground/40 cursor-not-allowed',
                    )}
                    aria-label={`Jump to letter ${letter}`}
                  >
                    {letter}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Empty state */}
        {items.length === 0 ? (
          <Card className="p-8 text-center space-y-3">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-muted">
              <Library className="size-7 text-muted-foreground" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-semibold">No glossary entries</h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Upload a question pack with glossary data to populate this view.
              </p>
            </div>
            <Button className="h-11" onClick={() => setView('upload')}>
              Upload data
            </Button>
          </Card>
        ) : filtered.length === 0 ? (
          <Card className="p-8 text-center space-y-3">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-muted">
              <Search className="size-7 text-muted-foreground" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-semibold">No glossary entries found</h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Try a different search term or clear your filters.
              </p>
            </div>
            <Button variant="outline" className="h-11" onClick={clearFilters}>
              Clear filters
            </Button>
          </Card>
        ) : (
          <div className="space-y-8">
            <AnimatePresence mode="popLayout">
              {grouped.map((group) => (
                <motion.section
                  key={group.letter}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-3 scroll-mt-4"
                  id={`glossary-letter-${group.letter}`}
                >
                  <div className="flex items-center gap-3 sticky top-0 z-10 bg-background/80 backdrop-blur-sm py-2">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-lg">
                      {group.letter}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {group.items.length} {group.items.length === 1 ? 'term' : 'terms'}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {group.items.map((item) => (
                      <GlossaryCard
                        key={`${item.questionId}-${item.sortKey}`}
                        item={item}
                        byKey={byKey}
                        onJumpToTerm={handleJumpToTerm}
                        onPractice={handlePracticeQuestion}
                      />
                    ))}
                  </div>
                </motion.section>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  )
}

// ===== Subject pill =====

function SubjectPill({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-sm font-medium transition-all',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        'min-h-[44px]',
        active
          ? 'bg-primary text-primary-foreground shadow-sm'
          : 'bg-muted text-foreground hover:bg-muted/70',
      )}
    >
      {children}
    </button>
  )
}

// ===== Glossary card =====

function GlossaryCard({
  item,
  byKey,
  onJumpToTerm,
  onPractice,
}: {
  item: GlossaryItem
  byKey: Map<string, GlossaryItem>
  onJumpToTerm: (term: string) => void
  onPractice: (item: GlossaryItem) => void
}) {
  const slug = slugify(item.term)
  return (
    <Card
      id={`glossary-term-${slug}`}
      className={cn(
        'p-4 sm:p-5 gap-3 transition-all',
        'hover:shadow-md hover:border-primary/30',
        'rounded-xl border',
      )}
    >
      {/* Header: term + subject badge */}
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg sm:text-xl font-bold leading-tight">
          <MathText>{item.term}</MathText>
        </h3>
        <Badge
          variant="outline"
          className={cn('shrink-0 gap-1', getSubjectBadgeClass(item.subject))}
        >
          <SubjectIcon subject={item.subject} className="size-3" />
          {item.subject}
        </Badge>
      </div>

      {/* Definition */}
      <div className="text-sm leading-relaxed text-foreground/90">
        <MathText>{item.definition}</MathText>
      </div>

      {/* Example equation */}
      {item.exampleEquation && (
        <div className="rounded-md bg-muted/50 border border-border/60 p-3">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-muted-foreground mb-1.5">
            <FunctionSquare className="size-3" /> Example
          </div>
          <div className="overflow-x-auto">
            <MathExpr tex={item.exampleEquation} display />
          </div>
        </div>
      )}

      {/* Related terms */}
      {item.relatedTerms.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wide text-muted-foreground">
            <Link2 className="size-3" /> Related
          </span>
          {item.relatedTerms.map((rt, i) => {
            const exists = byKey.has(rt.toLowerCase())
            return exists ? (
              <button
                key={`${rt}-${i}`}
                type="button"
                onClick={() => onJumpToTerm(rt)}
                className={cn(
                  'inline-flex items-center h-6 px-2 rounded-full text-xs font-medium transition-all',
                  'bg-primary/10 text-primary hover:bg-primary/20 cursor-pointer',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                )}
              >
                {rt}
              </button>
            ) : (
              <span
                key={`${rt}-${i}`}
                className="inline-flex items-center h-6 px-2 rounded-full text-xs font-medium bg-muted text-muted-foreground"
              >
                {rt}
              </span>
            )
          })}
        </div>
      )}

      {/* Footer: breadcrumb + practice CTA */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/60 mt-1">
        <div className="flex items-center gap-1 text-xs text-muted-foreground min-w-0">
          <span className="truncate">{item.unit}</span>
          <ChevronRight className="size-3 shrink-0" />
          <span className="truncate">Grade {item.grade}</span>
          <ChevronRight className="size-3 shrink-0" />
          <button
            type="button"
            onClick={() => onPractice(item)}
            className="font-mono text-[11px] text-primary hover:underline truncate"
            title={`Practice question ${item.questionId}`}
          >
            {item.questionId}
          </button>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 px-2 text-xs text-primary hover:text-primary hover:bg-primary/10"
          onClick={() => onPractice(item)}
        >
          <Play className="size-3" /> Practice
        </Button>
      </div>
    </Card>
  )
}
