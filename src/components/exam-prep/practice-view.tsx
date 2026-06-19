'use client'

import * as React from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Bookmark,
  BookmarkCheck,
  StickyNote,
  MoreHorizontal,
  Check,
  X,
  Lightbulb,
  Search,
  Share2,
  Clipboard,
  Copy,
  HelpCircle,
  AlertTriangle,
  ListChecks,
  Sigma,
  FileText,
  Sparkles,
  BookOpen,
} from 'lucide-react'
import { toast } from 'sonner'

import { useAppStore } from '@/lib/store'
import { MathText, MathExpr } from '@/components/exam-prep/math'
import { MCQ_TYPES } from '@/lib/types'
import type { Question, FormulaAnalysis, TieredExplanations, BloomLevel } from '@/lib/types'
import { cn } from '@/lib/utils'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/components/ui/collapsible'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from '@/components/ui/tooltip'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table'

// ===== Constants =====

type Tier = 'beginner' | 'intermediate' | 'advanced'

const DIFFICULTY_BADGE: Record<string, string> = {
  easy: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  medium: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  hard: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
}

const DIFFICULTY_LABEL: Record<string, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
}

const BLOOM_COLORS: Record<BloomLevel, string> = {
  Remember: 'border-emerald-300/40 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  Understand: 'border-teal-300/40 bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300',
  Apply: 'border-amber-300/40 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  Analyse: 'border-orange-300/40 bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300',
  Evaluate: 'border-rose-300/40 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
  Create: 'border-fuchsia-300/40 bg-fuchsia-50 text-fuchsia-700 dark:bg-fuchsia-950/40 dark:text-fuchsia-300',
}

const TIER_ORDER: Tier[] = ['beginner', 'intermediate', 'advanced']

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const

// ===== Memoized Question Option =====

interface QuestionOptionProps {
  letter: string
  text: string
  selected: boolean
  submitted: boolean
  isCorrect: boolean
  isWrongSelection: boolean
  onSelect: (letter: string) => void
}

const QuestionOption = React.memo(function QuestionOption({
  letter,
  text,
  selected,
  submitted,
  isCorrect,
  isWrongSelection,
  onSelect,
}: QuestionOptionProps) {
  let containerClass: string
  if (submitted) {
    if (isCorrect) {
      containerClass =
        'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-700'
    } else if (isWrongSelection) {
      containerClass =
        'border-rose-500 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-700'
    } else {
      containerClass = 'border-border opacity-55'
    }
  } else if (selected) {
    containerClass = 'border-primary bg-primary/5 ring-2 ring-primary/30'
  } else {
    containerClass = 'border-border hover:border-primary/50 hover:bg-muted/60'
  }

  let circleClass: string
  if (submitted && isCorrect) {
    circleClass = 'border-emerald-500 bg-emerald-500 text-white'
  } else if (submitted && isWrongSelection) {
    circleClass = 'border-rose-500 bg-rose-500 text-white'
  } else if (!submitted && selected) {
    circleClass = 'border-primary bg-primary text-primary-foreground'
  } else {
    circleClass = 'border-muted-foreground/30 text-muted-foreground'
  }

  let icon: React.ReactNode = null
  if (submitted && isCorrect) {
    icon = <Check className="size-5 text-emerald-600 dark:text-emerald-400" aria-hidden />
  } else if (submitted && isWrongSelection) {
    icon = <X className="size-5 text-rose-600 dark:text-rose-400" aria-hidden />
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(letter)}
      disabled={submitted}
      aria-pressed={selected}
      aria-label={`Option ${letter}${submitted && isCorrect ? ' (correct)' : ''}${
        submitted && isWrongSelection ? ' (your incorrect answer)' : ''
      }`}
      className={cn(
        'option-transition group relative flex w-full items-start gap-3 rounded-xl border p-4 text-left',
        'min-h-[60px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        'disabled:cursor-default',
        containerClass,
      )}
    >
      <span
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-base font-semibold transition-colors',
          circleClass,
        )}
      >
        {letter}
      </span>
      <div className="flex-1 pt-1 text-sm leading-relaxed sm:text-base">
        <MathText>{text}</MathText>
      </div>
      {icon ? <span className="mt-1 shrink-0">{icon}</span> : null}
    </button>
  )
})

// ===== Empty State =====

function EmptyState({ onBrowse, message }: { onBrowse: () => void; message?: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center gap-4 px-6 py-20 text-center sm:py-28">
      <div className="rounded-full bg-muted p-5">
        <BookOpen className="size-9 text-muted-foreground" aria-hidden />
      </div>
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{message ?? 'No active practice session'}</h2>
        <p className="text-sm text-muted-foreground">
          Start a practice session from the dashboard, or browse the question bank to pick one.
        </p>
      </div>
      <Button onClick={onBrowse} size="lg" className="mt-2 h-12">
        Browse questions
      </Button>
    </div>
  )
}

// ===== Feedback Banner =====

function FeedbackBanner({ correct }: { correct: boolean }) {
  if (correct) {
    return (
      <Alert className="border-emerald-500/50 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
        <Check className="size-5 text-emerald-600 dark:text-emerald-400" />
        <AlertTitle className="text-base font-semibold">Correct!</AlertTitle>
        <AlertDescription className="text-emerald-800/80 dark:text-emerald-200/80">
          Nice work. Review the explanation below to lock in your understanding.
        </AlertDescription>
      </Alert>
    )
  }
  return (
    <Alert variant="destructive" className="border-rose-500/50 bg-rose-50 dark:bg-rose-950/40">
      <X className="size-5" />
      <AlertTitle className="text-base font-semibold">Incorrect</AlertTitle>
      <AlertDescription>
        That&apos;s okay — read the explanation carefully. Mistakes are how we learn.
      </AlertDescription>
    </Alert>
  )
}

// ===== Reasoning Steps =====

function ReasoningSteps({ steps }: { steps: string[] }) {
  const [open, setOpen] = React.useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-1.5 text-left text-sm font-semibold"
        >
          <ListChecks className="size-4 text-primary" aria-hidden />
          <span>Reasoning steps</span>
          <span className="ml-auto flex items-center text-xs font-normal text-muted-foreground">
            {steps.length} step{steps.length === 1 ? '' : 's'}
            <ChevronDown
              className={cn('ml-1 size-4 transition-transform', open && 'rotate-180')}
              aria-hidden
            />
          </span>
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2">
        <ol className="space-y-2 text-sm">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-2.5">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {i + 1}
              </span>
              <span className="leading-relaxed pt-0.5">
                <MathText>{s}</MathText>
              </span>
            </li>
          ))}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  )
}

// ===== Formula Analysis =====

function FormulaAnalysisSection({
  analyses,
  formulas,
}: {
  analyses: FormulaAnalysis[]
  formulas: string[]
}) {
  const [open, setOpen] = React.useState(false)
  const analyzedSet = React.useMemo(
    () => new Set(analyses.map((a) => a.formula)),
    [analyses],
  )
  const extraFormulas = React.useMemo(
    () => (formulas ?? []).filter((f) => !analyzedSet.has(f)),
    [formulas, analyzedSet],
  )

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-1.5 text-left text-sm font-semibold"
        >
          <Sigma className="size-4 text-primary" aria-hidden />
          <span>Formula analysis</span>
          <span className="ml-auto flex items-center text-xs font-normal text-muted-foreground">
            {analyses.length + extraFormulas.length} formula
            {analyses.length + extraFormulas.length === 1 ? '' : 's'}
            <ChevronDown
              className={cn('ml-1 size-4 transition-transform', open && 'rotate-180')}
              aria-hidden
            />
          </span>
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-3 space-y-3">
        {analyses.map((fa, i) => (
          <div
            key={i}
            className="rounded-lg border border-border/60 bg-muted/30 p-3"
          >
            {fa.name ? (
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {fa.name}
              </div>
            ) : null}
            <div className="mb-3 overflow-x-auto rounded bg-background p-2 text-center">
              <MathExpr tex={fa.formula} display />
            </div>
            {fa.variables && fa.variables.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">Symbol</TableHead>
                    <TableHead>Meaning</TableHead>
                    <TableHead className="w-24">Unit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fa.variables.map((v, j) => (
                    <TableRow key={j}>
                      <TableCell className="font-mono">
                        <MathExpr tex={v.symbol} />
                      </TableCell>
                      <TableCell className="whitespace-normal text-sm">{v.meaning}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {v.unit || '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : null}
          </div>
        ))}
        {extraFormulas.length > 0 ? (
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Other formulas used
            </div>
            {extraFormulas.map((f, i) => (
              <div
                key={i}
                className="overflow-x-auto rounded border border-border/60 bg-background p-2 text-center"
              >
                <MathExpr tex={f} display />
              </div>
            ))}
          </div>
        ) : null}
      </CollapsibleContent>
    </Collapsible>
  )
}

// ===== Misconceptions =====

function MisconceptionsSection({ items }: { items: string[] }) {
  const [open, setOpen] = React.useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-1.5 text-left text-sm font-semibold text-amber-700 dark:text-amber-400"
        >
          <AlertTriangle className="size-4" aria-hidden />
          <span>Common misconceptions</span>
          <span className="ml-auto flex items-center text-xs font-normal text-muted-foreground">
            {items.length} warning{items.length === 1 ? '' : 's'}
            <ChevronDown
              className={cn('ml-1 size-4 transition-transform', open && 'rotate-180')}
              aria-hidden
            />
          </span>
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2">
        <ul className="space-y-2">
          {items.map((m, i) => (
            <li
              key={i}
              className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-sm dark:border-amber-900 dark:bg-amber-950/20"
            >
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden
              />
              <span className="leading-relaxed">
                <MathText>{m}</MathText>
              </span>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  )
}

// ===== Explanation Panel =====

interface ExplanationPanelProps {
  tiered: TieredExplanations
  tier: Tier
  onTierChange: (tier: Tier) => void
}

function ExplanationPanel({ tiered, tier, onTierChange }: ExplanationPanelProps) {
  const [defOpen, setDefOpen] = React.useState(false)
  const hasDef = Boolean(tiered.definition || tiered.concept_summary)
  const hasReasoning = tiered.reasoning_steps && tiered.reasoning_steps.length > 0
  const hasFormulas =
    (tiered.formula_analysis && tiered.formula_analysis.length > 0) || false
  const hasMisconceptions = tiered.misconceptions && tiered.misconceptions.length > 0
  const hasRelated = tiered.related_concepts && tiered.related_concepts.length > 0

  return (
    <Card className="overflow-hidden">
      <CardContent className="space-y-4 p-4 sm:p-5">
        {/* Definition & Concept Summary (smaller, above tabs) */}
        {hasDef ? (
          <Collapsible open={defOpen} onOpenChange={setDefOpen}>
            <CollapsibleTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center gap-1.5 text-left text-sm font-semibold"
              >
                <BookOpen className="size-4 text-primary" aria-hidden />
                <span>Definition &amp; Concept Summary</span>
                <ChevronDown
                  className={cn(
                    'ml-auto size-4 transition-transform text-muted-foreground',
                    defOpen && 'rotate-180',
                  )}
                  aria-hidden
                />
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-3 space-y-3 text-sm">
              {tiered.definition ? (
                <div>
                  <div className="mb-0.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Definition
                  </div>
                  <div className="leading-relaxed">
                    <MathText>{tiered.definition}</MathText>
                  </div>
                </div>
              ) : null}
              {tiered.concept_summary ? (
                <div>
                  <div className="mb-0.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Concept Summary
                  </div>
                  <div className="leading-relaxed">
                    <MathText>{tiered.concept_summary}</MathText>
                  </div>
                </div>
              ) : null}
            </CollapsibleContent>
          </Collapsible>
        ) : null}

        {/* Tier tabs */}
        <Tabs value={tier} onValueChange={(v) => onTierChange(v as Tier)}>
          <TabsList className="h-11 w-full">
            <TabsTrigger value="beginner" className="flex-1">
              Beginner
            </TabsTrigger>
            <TabsTrigger value="intermediate" className="flex-1">
              Intermediate
            </TabsTrigger>
            <TabsTrigger value="advanced" className="flex-1">
              Advanced
            </TabsTrigger>
          </TabsList>
          <TabsContent value="beginner" className="mt-3 text-sm leading-relaxed">
            <MathText>{tiered.beginner}</MathText>
          </TabsContent>
          <TabsContent value="intermediate" className="mt-3 text-sm leading-relaxed">
            <MathText>{tiered.intermediate}</MathText>
          </TabsContent>
          <TabsContent value="advanced" className="mt-3 text-sm leading-relaxed">
            <MathText>{tiered.advanced}</MathText>
          </TabsContent>
        </Tabs>

        {/* Reasoning steps */}
        {hasReasoning ? <ReasoningSteps steps={tiered.reasoning_steps} /> : null}

        {/* Formula analysis */}
        {hasFormulas ? (
          <FormulaAnalysisSection
            analyses={tiered.formula_analysis}
            formulas={[]}
          />
        ) : null}

        {/* Misconceptions */}
        {hasMisconceptions ? <MisconceptionsSection items={tiered.misconceptions} /> : null}

        {/* Related concepts */}
        {hasRelated ? (
          <div>
            <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Related concepts
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tiered.related_concepts.map((c, i) => (
                <Badge
                  key={i}
                  variant="secondary"
                  className="cursor-default font-normal"
                >
                  {c}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}

        {/* Revision note */}
        {tiered.revision_note ? (
          <div className="border-t pt-3">
            <div className="flex items-start gap-1.5 text-xs italic text-muted-foreground">
              <Sparkles className="mt-0.5 size-3.5 shrink-0 not-italic" aria-hidden />
              <span>
                <MathText>{tiered.revision_note}</MathText>
              </span>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}

// ===== Action Bar =====

interface ActionBarProps {
  onCopyQuestion: () => void
  onCopyExplanation: () => void
  onCopyAll: () => void
  onGoogle: () => void
  onShare: () => void
  onBookmark: () => void
  isBookmarked: boolean
  onNote: () => void
  hasNote: boolean
}

function ActionBar({
  onCopyQuestion,
  onCopyExplanation,
  onCopyAll,
  onGoogle,
  onShare,
  onBookmark,
  isBookmarked,
  onNote,
  hasNote,
}: ActionBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-1 rounded-xl border bg-card p-1.5">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-10 gap-1.5">
            <Copy className="size-4" aria-hidden />
            <span className="hidden sm:inline">Copy</span>
            <ChevronDown className="size-3 opacity-60" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuLabel>Copy to clipboard</DropdownMenuLabel>
          <DropdownMenuItem onClick={onCopyQuestion}>
            <Copy className="size-4" /> Question only
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onCopyExplanation}>
            <FileText className="size-4" /> Current explanation
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onCopyAll}>
            <Clipboard className="size-4" /> Full question + answer
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Button variant="ghost" size="sm" onClick={onGoogle} className="h-10 gap-1.5">
        <Search className="size-4" aria-hidden />
        <span className="hidden sm:inline">Google</span>
      </Button>

      <Button variant="ghost" size="sm" onClick={onShare} className="h-10 gap-1.5">
        <Share2 className="size-4" aria-hidden />
        <span className="hidden sm:inline">Share</span>
      </Button>

      <div className="ml-auto flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={onBookmark}
          className={cn('h-10 gap-1.5', isBookmarked && 'text-amber-500 hover:text-amber-600')}
          aria-pressed={isBookmarked}
        >
          {isBookmarked ? (
            <BookmarkCheck className="size-4" aria-hidden />
          ) : (
            <Bookmark className="size-4" aria-hidden />
          )}
          <span className="hidden sm:inline">{isBookmarked ? 'Saved' : 'Save'}</span>
        </Button>

        <Button
          variant="ghost"
          size="sm"
          onClick={onNote}
          className={cn('h-10 gap-1.5', hasNote && 'text-primary')}
        >
          <StickyNote className="size-4" aria-hidden />
          <span className="hidden sm:inline">{hasNote ? 'Note' : 'Note'}</span>
        </Button>
      </div>
    </div>
  )
}

// ===== Note Dialog =====

interface NoteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  text: string
  onTextChange: (text: string) => void
  onSave: () => void
  questionId: string
  subject: string
  updatedAt: number | null
}

function NoteDialog({
  open,
  onOpenChange,
  text,
  onTextChange,
  onSave,
  questionId,
  subject,
  updatedAt,
}: NoteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <StickyNote className="size-5 text-primary" aria-hidden />
            Personal note
          </DialogTitle>
          <DialogDescription>
            A private note for <span className="font-mono">{questionId}</span> ({subject}). Notes
            are stored locally in your browser.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          placeholder="Write a mnemonic, your reasoning, or anything that helps you remember..."
          className="min-h-[140px]"
          autoFocus
        />
        {updatedAt ? (
          <p className="text-xs text-muted-foreground">
            Last edited {new Date(updatedAt).toLocaleString()}
          </p>
        ) : null}
        <DialogFooter>
          <Button variant="outline" className="h-11" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button className="h-11" onClick={onSave}>
            Save note
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ===== Shortcuts Dialog =====

function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const shortcuts: { keys: string; desc: string }[] = [
    { keys: '1 / 2 / 3 / 4', desc: 'Select option A / B / C / D' },
    { keys: 'Enter', desc: 'Submit answer (or go to next after submit)' },
    { keys: 'H', desc: 'Toggle hint' },
    { keys: 'E', desc: 'Cycle explanation tier' },
    { keys: '→ / Space', desc: 'Next question (after submit)' },
    { keys: '←', desc: 'Previous question (after submit)' },
    { keys: 'B', desc: 'Toggle bookmark' },
    { keys: 'Esc', desc: 'Exit practice session' },
    { keys: '?', desc: 'Show this help' },
  ]
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HelpCircle className="size-5 text-primary" aria-hidden />
            Keyboard shortcuts
          </DialogTitle>
          <DialogDescription>
            Shortcuts are disabled while typing in a text field or when a dialog is open. Toggle
            them in Settings.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1">
          {shortcuts.map((s) => (
            <div
              key={s.keys}
              className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 hover:bg-muted/60"
            >
              <span className="text-sm text-muted-foreground">{s.desc}</span>
              <kbd className="rounded border bg-muted px-2 py-0.5 font-mono text-xs font-semibold">
                {s.keys}
              </kbd>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ===== Main Component =====

/**
 * Top-level wrapper: handles the empty-state early return so that the
 * inner component (PracticeViewActive) can call hooks unconditionally.
 */
export function PracticeView() {
  const session = useAppStore((s) => s.practiceSession)
  const index = useAppStore((s) => s.practiceIndex)
  const questionsById = useAppStore((s) => s.questionsById)
  const setView = useAppStore((s) => s.setView)

  if (!session) {
    return <EmptyState onBrowse={() => setView('browse')} />
  }

  const questionId = session.questionIds[index]
  const q = questionsById.get(questionId)
  if (!q) {
    return <EmptyState onBrowse={() => setView('browse')} message="Question not found" />
  }

  return <PracticeViewActive q={q} />
}

interface PracticeViewActiveProps {
  q: Question
}

function PracticeViewActive({ q }: PracticeViewActiveProps) {
  // ===== Store state (selectors for granular re-renders) =====
  const session = useAppStore((s) => s.practiceSession)!
  const index = useAppStore((s) => s.practiceIndex)
  const selectedAnswer = useAppStore((s) => s.practiceSelectedAnswer)
  const submitted = useAppStore((s) => s.practiceSubmitted)
  const showHint = useAppStore((s) => s.practiceShowHint)
  const tier = useAppStore((s) => s.practiceExplanationTier)
  const settings = useAppStore((s) => s.settings)
  const notes = useAppStore((s) => s.notes)
  const bookmarks = useAppStore((s) => s.bookmarks)

  // ===== Actions =====
  const practiceSelect = useAppStore((s) => s.practiceSelect)
  const practiceSubmit = useAppStore((s) => s.practiceSubmit)
  const practiceNext = useAppStore((s) => s.practiceNext)
  const practicePrev = useAppStore((s) => s.practicePrev)
  const practiceToggleHint = useAppStore((s) => s.practiceToggleHint)
  const practiceSetTier = useAppStore((s) => s.practiceSetTier)
  const endPractice = useAppStore((s) => s.endPractice)
  const setView = useAppStore((s) => s.setView)
  const toggleBookmark = useAppStore((s) => s.toggleBookmark)
  const setNote = useAppStore((s) => s.setNote)

  // ===== Local UI state =====
  const [noteDialogOpen, setNoteDialogOpen] = React.useState(false)
  const [noteText, setNoteText] = React.useState('')
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false)

  const total = session.questionIds.length
  const isLast = index === total - 1
  const isCorrect = submitted && selectedAnswer === q.correct_answer
  const isBookmarked = bookmarks.has(q.question_id)
  const existingNote = notes.get(q.question_id)
  const tiered = q.explanations_tiered
  const progressPct = ((index + (submitted ? 1 : 0)) / total) * 100

  // ===== Action handlers =====
  function openNoteDialog() {
    setNoteText(existingNote?.text ?? '')
    setNoteDialogOpen(true)
  }

  async function saveNote() {
    await setNote(q.question_id, q.subject, noteText)
    setNoteDialogOpen(false)
    toast.success(noteText.trim() ? 'Note saved' : 'Note cleared')
  }

  function copyQuestion() {
    void navigator.clipboard.writeText(q.question)
    toast.success('Question copied')
  }

  function copyExplanation() {
    const text = tiered?.[tier] ?? q.explanation ?? ''
    void navigator.clipboard.writeText(text)
    toast.success('Explanation copied')
  }

  function copyAll() {
    const opts = q.options
    const text =
      `Q: ${q.question}\n\n` +
      `Options:\n` +
      `  A) ${opts.A ?? ''}\n` +
      `  B) ${opts.B ?? ''}\n` +
      `  C) ${opts.C ?? ''}\n` +
      `  D) ${opts.D ?? ''}\n\n` +
      `Answer: ${q.correct_answer} (${opts[q.correct_answer] ?? ''})\n\n` +
      `Topic: ${q.subject} > ${q.grade} > ${q.unit} > ${q.section}\n` +
      `Difficulty: ${q.difficulty_level} | Bloom: ${q.bloom_level ?? 'n/a'}`
    void navigator.clipboard.writeText(text)
    toast.success('Full question copied')
  }

  function googleSearch() {
    window.open(
      `https://www.google.com/search?q=${encodeURIComponent(q.question)}`,
      '_blank',
      'noopener,noreferrer',
    )
  }

  async function shareQuestion() {
    const shareData = {
      title: `${q.subject} — ${q.grade}`,
      text: `${q.question}\n\nAnswer: ${q.correct_answer}`,
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share(shareData)
      } catch {
        /* user cancelled — no-op */
      }
    } else {
      try {
        await navigator.clipboard.writeText(shareData.text)
        toast.success('Copied to clipboard (share unavailable)')
      } catch {
        toast.error('Could not share or copy')
      }
    }
  }

  // ===== Keyboard shortcuts =====
  React.useEffect(() => {
    if (!settings.keyboardShortcutsEnabled) return

    function handler(e: KeyboardEvent) {
      // Don't trigger when a dialog is open — Radix handles Escape to close
      if (noteDialogOpen || shortcutsOpen) return

      const target = document.activeElement as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'TEXTAREA' || tag === 'INPUT' || target?.isContentEditable) return

      // Number keys 1–4 select options (only if not submitted)
      if (!submitted && (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4')) {
        e.preventDefault()
        practiceSelect(OPTION_LETTERS[Number(e.key) - 1])
        return
      }

      if (e.key === 'Enter') {
        e.preventDefault()
        if (!submitted) {
          if (selectedAnswer) practiceSubmit()
        } else {
          practiceNext()
        }
        return
      }

      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault()
        practiceToggleHint()
        return
      }

      if (e.key === 'e' || e.key === 'E') {
        e.preventDefault()
        const cur = TIER_ORDER.indexOf(tier)
        practiceSetTier(TIER_ORDER[(cur + 1) % TIER_ORDER.length])
        return
      }

      if (submitted && (e.key === 'ArrowRight' || e.key === ' ')) {
        e.preventDefault()
        practiceNext()
        return
      }

      if (submitted && e.key === 'ArrowLeft') {
        e.preventDefault()
        practicePrev()
        return
      }

      if (e.key === 'b' || e.key === 'B') {
        e.preventDefault()
        void toggleBookmark(q)
        return
      }

      if (e.key === 'Escape') {
        e.preventDefault()
        endPractice()
        return
      }

      if (e.key === '?') {
        e.preventDefault()
        setShortcutsOpen(true)
        return
      }
    }

    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [
    settings.keyboardShortcutsEnabled,
    submitted,
    selectedAnswer,
    tier,
    noteDialogOpen,
    shortcutsOpen,
    q,
    practiceSelect,
    practiceSubmit,
    practiceNext,
    practicePrev,
    practiceToggleHint,
    practiceSetTier,
    toggleBookmark,
    endPractice,
  ])

  const hasFormulaSection =
    (tiered?.formula_analysis && tiered.formula_analysis.length > 0) ||
    (q.formula_used && q.formula_used.length > 0)

  return (
    <TooltipProvider delayDuration={200}>
      <div className="mx-auto w-full max-w-3xl px-3 pb-12 pt-3 sm:px-4 sm:pt-5">
        {/* ===== Top bar ===== */}
        <div className="mb-3 flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={endPractice}
            className="h-11 gap-1 px-3 text-muted-foreground hover:text-foreground"
            aria-label="Back to dashboard"
          >
            <ChevronLeft className="size-4" aria-hidden />
            <span className="hidden sm:inline">Back</span>
          </Button>

          {/* Breadcrumb */}
          <div className="flex min-w-0 flex-1 items-center justify-center">
            <span className="truncate text-center text-xs text-muted-foreground sm:text-sm">
              {q.subject} · {q.grade}
              <span className="hidden sm:inline"> · {q.unit}</span>
              {' · '}
              <span className="font-mono text-foreground/70">{q.question_id}</span>
            </span>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-0.5">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => void toggleBookmark(q)}
                  aria-label={isBookmarked ? 'Remove bookmark' : 'Add bookmark'}
                  className={cn('size-11', isBookmarked && 'text-amber-500 hover:text-amber-600')}
                >
                  {isBookmarked ? (
                    <BookmarkCheck className="size-5" aria-hidden />
                  ) : (
                    <Bookmark className="size-5" aria-hidden />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{isBookmarked ? 'Remove bookmark (B)' : 'Bookmark (B)'}</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={openNoteDialog}
                  aria-label={existingNote ? 'Edit note' : 'Add note'}
                  className={cn('size-11', existingNote && 'text-primary')}
                >
                  <StickyNote className="size-5" aria-hidden />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{existingNote ? 'Edit note' : 'Add note'}</TooltipContent>
            </Tooltip>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="More actions"
                  className="size-11"
                >
                  <MoreHorizontal className="size-5" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                <DropdownMenuItem onClick={copyQuestion}>
                  <Copy className="size-4" /> Copy question
                </DropdownMenuItem>
                <DropdownMenuItem onClick={copyExplanation}>
                  <FileText className="size-4" /> Copy explanation
                </DropdownMenuItem>
                <DropdownMenuItem onClick={copyAll}>
                  <Clipboard className="size-4" /> Copy all
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={googleSearch}>
                  <Search className="size-4" /> Google this question
                </DropdownMenuItem>
                <DropdownMenuItem onClick={shareQuestion}>
                  <Share2 className="size-4" /> Share
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setShortcutsOpen(true)}>
                  <HelpCircle className="size-4" /> Keyboard shortcuts
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* ===== Badges row + progress ===== */}
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <Badge
            variant="outline"
            className={cn('border', DIFFICULTY_BADGE[q.difficulty_level])}
          >
            {DIFFICULTY_LABEL[q.difficulty_level]}
          </Badge>
          {q.bloom_level ? (
            <Badge variant="outline" className={cn('border', BLOOM_COLORS[q.bloom_level])}>
              <Sparkles className="size-3" aria-hidden />
              {q.bloom_level}
            </Badge>
          ) : null}
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge variant="outline" className="font-mono">
                MCQ {q.mcq_type}
              </Badge>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
              <div className="font-semibold">{MCQ_TYPES[q.mcq_type]?.format ?? 'Unknown'}</div>
              <div className="text-xs opacity-90">
                {MCQ_TYPES[q.mcq_type]?.description ?? ''}
              </div>
            </TooltipContent>
          </Tooltip>

          <div className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="font-mono">
              Q{index + 1} of {total}
            </span>
          </div>
        </div>

        <Progress value={progressPct} className="mb-5 h-1.5" />

        {/* ===== Question card ===== */}
        <Card className="mb-4 gap-0 overflow-hidden py-0">
          <CardContent className="p-5 sm:p-6">
            {/* Visual placeholder */}
            {q.visual_system?.requires_visual && q.visual_system.visual_description ? (
              <div className="mb-4 rounded-lg border border-dashed border-amber-300 bg-amber-50/60 p-3 text-sm dark:border-amber-800 dark:bg-amber-950/20">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                  <FileText className="size-3.5" aria-hidden />
                  Visual: {q.visual_system.visual_type ?? 'diagram'}
                  {q.visual_system.visual_title ? ` — ${q.visual_system.visual_title}` : ''}
                </div>
                <p className="text-amber-900/80 dark:text-amber-200/80">
                  {q.visual_system.visual_description}
                </p>
              </div>
            ) : null}

            {/* Given values */}
            {q.numeric?.is_numeric && q.numeric.given_values ? (
              <div className="mb-4 rounded-lg border border-muted-foreground/15 bg-muted/40 p-3 text-sm">
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Given values
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-sm">
                  {Object.entries(q.numeric.given_values).map(([k, v]) => {
                    // given_values values may be strings ("5 kg") OR objects ({magnitude, unit})
                    const valueStr =
                      typeof v === 'string'
                        ? v
                        : v && typeof v === 'object' && ('magnitude' in v || 'unit' in v)
                          ? `${(v as { magnitude: unknown }).magnitude}${
                              (v as { unit?: string }).unit ? ` ${(v as { unit: string }).unit}` : ''
                            }`
                          : String(v ?? '')
                    return (
                      <span key={k}>
                        <span className="text-muted-foreground">{k} = </span>
                        <MathText>{valueStr}</MathText>
                      </span>
                    )
                  })}
                </div>
              </div>
            ) : null}

            {/* Question text */}
            <div className="text-[15px] leading-relaxed sm:text-base">
              <MathText>{q.question}</MathText>
            </div>
          </CardContent>
        </Card>

        {/* ===== Options ===== */}
        <div
          className="mb-4 grid grid-cols-1 gap-2.5 sm:gap-3 md:grid-cols-2"
          role="group"
          aria-label="Answer options"
        >
          {OPTION_LETTERS.map((letter) => (
            <QuestionOption
              key={letter}
              letter={letter}
              text={q.options[letter] ?? ''}
              selected={selectedAnswer === letter}
              submitted={submitted}
              isCorrect={q.correct_answer === letter}
              isWrongSelection={
                submitted && selectedAnswer === letter && selectedAnswer !== q.correct_answer
              }
              onSelect={practiceSelect}
            />
          ))}
        </div>

        {/* ===== Hint ===== */}
        {q.hint ? (
          <Collapsible open={showHint} onOpenChange={practiceToggleHint} className="mb-4">
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="gap-2 text-amber-700 hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-300"
              >
                <Lightbulb className="size-4" aria-hidden />
                <span>Hint</span>
                <ChevronDown
                  className={cn('size-3.5 transition-transform', showHint && 'rotate-180')}
                  aria-hidden
                />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-sm leading-relaxed dark:border-amber-900 dark:bg-amber-950/20">
              <MathText>{q.hint}</MathText>
            </CollapsibleContent>
          </Collapsible>
        ) : null}

        {/* ===== Submit button ===== */}
        {!submitted ? (
          <div className="mb-4 flex justify-center">
            <Button
              size="lg"
              onClick={practiceSubmit}
              disabled={!selectedAnswer}
              className="h-12 w-full md:w-auto md:min-w-[220px]"
            >
              Submit Answer
              <span className="ml-2 hidden text-xs opacity-70 sm:inline">↵ Enter</span>
            </Button>
          </div>
        ) : null}

        {/* ===== Feedback panel ===== */}
        {submitted ? (
          <div className="animate-slide-up mb-4 space-y-4">
            <FeedbackBanner correct={!!isCorrect} />

            {/* Correct answer */}
            <div className="rounded-lg border bg-muted/40 p-3 text-sm">
              <span className="text-muted-foreground">The correct answer is </span>
              <span className="font-semibold text-foreground">{q.correct_answer})</span>{' '}
              <MathText>{q.options[q.correct_answer]}</MathText>
            </div>

            {/* Explanation panel */}
            {tiered ? (
              <ExplanationPanel tiered={tiered} tier={tier} onTierChange={practiceSetTier} />
            ) : q.explanation ? (
              <Card className="overflow-hidden">
                <CardContent className="p-4">
                  <div className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
                    <FileText className="size-4 text-primary" aria-hidden />
                    Explanation
                  </div>
                  <div className="text-sm leading-relaxed">
                    <MathText>{q.explanation}</MathText>
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {/* Standalone formula section (when no tiered explanations) */}
            {!tiered && hasFormulaSection && q.formula_used.length > 0 ? (
              <Card className="overflow-hidden">
                <CardContent className="p-4">
                  <FormulaAnalysisSection analyses={[]} formulas={q.formula_used} />
                </CardContent>
              </Card>
            ) : null}

            {/* Action bar */}
            <ActionBar
              onCopyQuestion={copyQuestion}
              onCopyExplanation={copyExplanation}
              onCopyAll={copyAll}
              onGoogle={googleSearch}
              onShare={shareQuestion}
              onBookmark={() => void toggleBookmark(q)}
              isBookmarked={isBookmarked}
              onNote={openNoteDialog}
              hasNote={!!existingNote}
            />
          </div>
        ) : null}

        {/* ===== Navigation footer ===== */}
        <div className="mt-6 flex items-center justify-between gap-2 border-t pt-4">
          <Button
            variant="outline"
            onClick={practicePrev}
            disabled={index === 0}
            className="h-11 gap-1"
            aria-label="Previous question"
          >
            <ChevronLeft className="size-4" aria-hidden />
            <span className="hidden sm:inline">Previous</span>
          </Button>

          <div className="text-center text-[10px] leading-tight text-muted-foreground sm:text-xs">
            <span className="hidden sm:inline">
              <kbd className="font-mono">1-4</kbd> select ·{' '}
              <kbd className="font-mono">↵</kbd> submit ·{' '}
              <kbd className="font-mono">H</kbd> hint ·{' '}
              <kbd className="font-mono">E</kbd> tier ·{' '}
              <kbd className="font-mono">←/→</kbd> navigate ·{' '}
              <kbd className="font-mono">?</kbd> help
            </span>
            <span className="sm:hidden">Use ← → to navigate</span>
          </div>

          <Button
            onClick={practiceNext}
            className="h-11 gap-1"
            aria-label={isLast ? 'Finish session' : 'Next question'}
          >
            {isLast ? (
              <>
                <span>Finish</span>
                <Check className="size-4" aria-hidden />
              </>
            ) : (
              <>
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="size-4" aria-hidden />
              </>
            )}
          </Button>
        </div>
      </div>

      {/* ===== Dialogs ===== */}
      <NoteDialog
        open={noteDialogOpen}
        onOpenChange={setNoteDialogOpen}
        text={noteText}
        onTextChange={setNoteText}
        onSave={saveNote}
        questionId={q.question_id}
        subject={q.subject}
        updatedAt={existingNote?.updatedAt ?? null}
      />

      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </TooltipProvider>
  )
}
