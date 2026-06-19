'use client'

import * as React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAppStore } from '@/lib/store'
import type { Question } from '@/lib/types'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Switch } from '@/components/ui/switch'
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Dna,
  FlaskConical,
  Calculator,
  Atom,
  RotateCw,
  ThumbsDown,
  ThumbsUp,
  CheckCircle2,
  Sparkles,
  GraduationCap,
  Layers,
  Library,
  Inbox,
} from 'lucide-react'
import { MathText } from './math'
import { cn } from '@/lib/utils'

// ===== Subject styling =====
type SubjectStyle = {
  Icon: React.ComponentType<{ className?: string }>
  bg: string
  fg: string
  bar: string
  ring: string
  gradient: string
}

function getSubjectStyle(subject: string): SubjectStyle {
  const s = subject.toLowerCase()
  if (s.includes('bio'))
    return {
      Icon: Dna,
      bg: 'bg-success/10',
      fg: 'text-success',
      bar: 'bg-success',
      ring: 'hover:border-success/40 hover:shadow-md',
      gradient: 'from-success/15 to-success/5',
    }
  if (s.includes('chem'))
    return {
      Icon: FlaskConical,
      bg: 'bg-warning/15',
      fg: 'text-warning',
      bar: 'bg-warning',
      ring: 'hover:border-warning/50 hover:shadow-md',
      gradient: 'from-warning/20 to-warning/5',
    }
  if (s.includes('math'))
    return {
      Icon: Calculator,
      bg: 'bg-primary/10',
      fg: 'text-primary',
      bar: 'bg-primary',
      ring: 'hover:border-primary/40 hover:shadow-md',
      gradient: 'from-primary/15 to-primary/5',
    }
  if (s.includes('phys'))
    return {
      Icon: Atom,
      bg: 'bg-secondary/10',
      fg: 'text-secondary',
      bar: 'bg-secondary',
      ring: 'hover:border-secondary/50 hover:shadow-md',
      gradient: 'from-secondary/15 to-secondary/5',
    }
  return {
    Icon: BookOpen,
    bg: 'bg-primary/10',
    fg: 'text-primary',
    bar: 'bg-primary',
    ring: 'hover:border-primary/40 hover:shadow-md',
    gradient: 'from-primary/15 to-primary/5',
  }
}

// ===== Flashcard helpers =====

function getFlashcardSides(q: Question): { front: string; back: string } | null {
  const tiered = q.explanations_tiered?.flashcard
  const meta = q.publishing_metadata
  const front = tiered?.front?.trim() || meta?.flashcard_front?.trim() || null
  if (!front) return null
  const back =
    tiered?.back?.trim() ||
    meta?.flashcard_back?.trim() ||
    q.options?.[q.correct_answer] ||
    q.correct_answer ||
    ''
  return { front, back }
}

function cardKeyFor(q: Question): string {
  return `${q.subject}::${q.grade}::${q.unit}::${q.question_id}`
}

// ===== Main component =====

export function FlashcardsView() {
  const tree = useAppStore((s) => s.tree)
  const questions = useAppStore((s) => s.questions)
  const flashcardSubject = useAppStore((s) => s.flashcardSubject)
  const flashcardGrade = useAppStore((s) => s.flashcardGrade)
  const flashcardUnit = useAppStore((s) => s.flashcardUnit)
  const flashcardIndex = useAppStore((s) => s.flashcardIndex)
  const flashcardFlipped = useAppStore((s) => s.flashcardFlipped)
  const flashcardProgress = useAppStore((s) => s.flashcardProgress)
  const setFlashcard = useAppStore((s) => s.setFlashcard)
  const flashcardNext = useAppStore((s) => s.flashcardNext)
  const flashcardPrev = useAppStore((s) => s.flashcardPrev)
  const flashcardFlip = useAppStore((s) => s.flashcardFlip)
  const flashcardMark = useAppStore((s) => s.flashcardMark)
  const setView = useAppStore((s) => s.setView)

  const [studying, setStudying] = React.useState(false)
  const [onlyStillLearning, setOnlyStillLearning] = React.useState(false)
  const [completed, setCompleted] = React.useState(false)

  // Reset completion when scope/filter changes
  React.useEffect(() => {
    setCompleted(false)
  }, [flashcardSubject, flashcardGrade, flashcardUnit, onlyStillLearning])

  // All flashcard-eligible questions in current scope (subject [grade [unit]])
  const allCards = React.useMemo(() => {
    if (!flashcardSubject) return [] as Question[]
    return questions.filter((q) => {
      if (q.subject !== flashcardSubject) return false
      if (flashcardGrade && q.grade !== flashcardGrade) return false
      if (flashcardUnit && q.unit !== flashcardUnit) return false
      return getFlashcardSides(q) !== null
    })
  }, [questions, flashcardSubject, flashcardGrade, flashcardUnit])

  const displayedCards = React.useMemo(() => {
    if (!onlyStillLearning) return allCards
    return allCards.filter((q) => {
      const p = flashcardProgress.get(cardKeyFor(q))
      return p?.status === 'still_learning'
    })
  }, [allCards, onlyStillLearning, flashcardProgress])

  // Counts
  const knowItCount = React.useMemo(
    () =>
      displayedCards.filter((q) => flashcardProgress.get(cardKeyFor(q))?.status === 'know_it').length,
    [displayedCards, flashcardProgress],
  )
  const stillLearningCount = displayedCards.length - knowItCount

  const currentIndex = displayedCards.length
    ? Math.min(flashcardIndex, displayedCards.length - 1)
    : 0
  const currentCard = displayedCards[currentIndex]
  const isLast = displayedCards.length > 0 && currentIndex === displayedCards.length - 1

  const handleStart = React.useCallback(
    (subject: string, grade: string | null, unit: string | null) => {
      setFlashcard(subject, grade, unit)
      setOnlyStillLearning(false)
      setCompleted(false)
      setStudying(true)
    },
    [setFlashcard],
  )

  const handleBackFromStudy = React.useCallback(() => {
    setStudying(false)
    // Drop one level: if unit set, clear it; else if grade set, clear it; else clear all
    if (flashcardUnit) setFlashcard(flashcardSubject, flashcardGrade, null)
    else if (flashcardGrade) setFlashcard(flashcardSubject, null, null)
    else setFlashcard(null, null, null)
  }, [setFlashcard, flashcardSubject, flashcardGrade, flashcardUnit])

  const handleMark = React.useCallback(
    async (status: 'know_it' | 'still_learning') => {
      if (!currentCard) return
      const key = cardKeyFor(currentCard)
      await flashcardMark(status, key, currentCard.question_id)
      if (isLast) {
        setCompleted(true)
      } else {
        flashcardNext()
      }
    },
    [currentCard, isLast, flashcardMark, flashcardNext],
  )

  const handleNext = React.useCallback(() => {
    if (isLast) {
      setCompleted(true)
    } else {
      flashcardNext()
    }
  }, [isLast, flashcardNext])

  const handleRestart = React.useCallback(() => {
    setCompleted(false)
    setFlashcard(flashcardSubject, flashcardGrade, flashcardUnit)
  }, [setFlashcard, flashcardSubject, flashcardGrade, flashcardUnit])

  const handleToggleFilter = React.useCallback(
    (checked: boolean) => {
      setOnlyStillLearning(checked)
      // reset index
      setFlashcard(flashcardSubject, flashcardGrade, flashcardUnit)
    },
    [setFlashcard, flashcardSubject, flashcardGrade, flashcardUnit],
  )

  // === Scope selector ===
  if (!studying) {
    return (
      <ScopeSelector
        tree={tree}
        questions={questions}
        subject={flashcardSubject}
        grade={flashcardGrade}
        unit={flashcardUnit}
        setFlashcard={setFlashcard}
        onStart={handleStart}
        onExit={() => setView('dashboard')}
      />
    )
  }

  // === Active flashcard view ===
  const sides = currentCard ? getFlashcardSides(currentCard) : null

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        {/* Top bar + breadcrumb */}
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleBackFromStudy}
            className="size-11 shrink-0"
            aria-label="Back to scope selector"
          >
            <ArrowLeft className="size-5" />
          </Button>
          <Breadcrumb>
            <BreadcrumbList className="text-xs sm:text-sm">
              <BreadcrumbItem>
                <BreadcrumbPage className="text-muted-foreground">Flashcards</BreadcrumbPage>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage className="font-medium">
                  {flashcardSubject}
                </BreadcrumbPage>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage className="text-muted-foreground truncate max-w-[120px] sm:max-w-none">
                  {flashcardGrade || 'All grades'}
                </BreadcrumbPage>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage className="text-muted-foreground truncate max-w-[140px] sm:max-w-none">
                  {flashcardUnit || 'All units'}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        <AnimatePresence mode="wait">
          {completed ? (
            <motion.div
              key="completion"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.3 }}
            >
              <CompletionSummary
                total={displayedCards.length}
                knowIt={knowItCount}
                stillLearning={stillLearningCount}
                onRestart={handleRestart}
                onBackToScope={handleBackFromStudy}
              />
            </motion.div>
          ) : displayedCards.length === 0 ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="p-8 text-center space-y-4">
                <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-muted">
                  <Inbox className="size-7 text-muted-foreground" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-semibold">
                    {onlyStillLearning
                      ? 'No cards marked as still learning'
                      : 'No flashcards in this scope'}
                  </h3>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto">
                    {onlyStillLearning
                      ? 'Mark cards as "Still Learning" while studying to focus your review here.'
                      : 'This subject, grade, or unit has no flashcard data yet. Try a broader scope.'}
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
                  {onlyStillLearning && (
                    <Button
                      variant="outline"
                      className="h-11"
                      onClick={() => handleToggleFilter(false)}
                    >
                      Show all cards
                    </Button>
                  )}
                  <Button className="h-11" onClick={handleBackFromStudy}>
                    Change scope
                  </Button>
                </div>
              </Card>
            </motion.div>
          ) : (
            <motion.div
              key={`card-${currentIndex}-${flashcardSubject}-${flashcardGrade}-${flashcardUnit}-${onlyStillLearning}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.3 }}
              className="space-y-6"
            >
              {/* Counter + quick stats */}
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm font-medium text-muted-foreground">
                  Card{' '}
                  <span className="text-foreground font-semibold">{currentIndex + 1}</span>{' '}
                  of {displayedCards.length}
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="flex items-center gap-1 text-success">
                    <ThumbsUp className="size-3" /> {knowItCount}
                  </span>
                  <span className="flex items-center gap-1 text-destructive">
                    <ThumbsDown className="size-3" /> {stillLearningCount}
                  </span>
                </div>
              </div>

              <Progress value={((currentIndex + 1) / displayedCards.length) * 100} className="h-1.5" />

              {/* Flashcard */}
              <div className="[perspective:1600px]">
                <motion.div
                  className="relative [transform-style:preserve-3d] cursor-pointer select-none"
                  animate={{ rotateY: flashcardFlipped ? 180 : 0 }}
                  transition={{ duration: 0.5, ease: 'easeInOut' }}
                  onClick={() => flashcardFlip()}
                  role="button"
                  tabIndex={0}
                  aria-label={flashcardFlipped ? 'Showing answer. Click to flip back.' : 'Showing question. Click to flip to answer.'}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault()
                      flashcardFlip()
                    }
                  }}
                >
                  {/* Front */}
                  <div className="[backface-visibility:hidden]">
                    <Card
                      className={cn(
                        'min-h-[280px] sm:min-h-[340px] flex flex-col justify-center items-center text-center gap-4 p-6 sm:p-8',
                        'bg-gradient-to-br from-card to-muted/30',
                      )}
                    >
                      <Badge variant="secondary" className="text-xs uppercase tracking-wide">
                        <Sparkles className="size-3" /> Question
                      </Badge>
                      {sides && (
                        <div className="text-base sm:text-lg font-medium leading-relaxed max-w-xl">
                          <MathText>{sides.front}</MathText>
                        </div>
                      )}
                      <div className="text-xs text-muted-foreground flex items-center gap-1 mt-2">
                        <RotateCw className="size-3" /> Tap to flip
                      </div>
                    </Card>
                  </div>
                  {/* Back */}
                  <div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]">
                    <Card
                      className={cn(
                        'min-h-[280px] sm:min-h-[340px] flex flex-col justify-center items-center text-center gap-4 p-6 sm:p-8',
                        'bg-gradient-to-br from-secondary/10 to-primary/5',
                        'border-secondary/30',
                      )}
                    >
                      <Badge
                        variant="outline"
                        className="text-xs uppercase tracking-wide border-success/40 text-success"
                      >
                        <CheckCircle2 className="size-3" /> Answer
                      </Badge>
                      {sides && (
                        <div className="text-base sm:text-lg font-medium leading-relaxed max-w-xl">
                          <MathText>{sides.back}</MathText>
                        </div>
                      )}
                      <div className="text-[11px] font-mono text-muted-foreground mt-1">
                        {currentCard?.question_id}
                      </div>
                    </Card>
                  </div>
                </motion.div>
              </div>

              {/* Action buttons */}
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="outline"
                  className="h-12 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => handleMark('still_learning')}
                >
                  <ThumbsDown className="size-4" /> Still Learning
                </Button>
                <Button
                  variant="outline"
                  className="h-12 border-success/40 text-success hover:bg-success/10 hover:text-success"
                  onClick={() => handleMark('know_it')}
                >
                  <ThumbsUp className="size-4" /> Know It
                </Button>
              </div>

              {/* Navigation */}
              <div className="flex items-center justify-between gap-3">
                <Button
                  variant="outline"
                  className="h-11"
                  onClick={flashcardPrev}
                  disabled={currentIndex === 0}
                >
                  <ChevronLeft className="size-4" /> Previous
                </Button>
                <Button
                  variant="outline"
                  className="h-11"
                  onClick={handleNext}
                >
                  {isLast ? 'Finish' : 'Next'} <ChevronRight className="size-4" />
                </Button>
              </div>

              {/* Filter toggle */}
              <div className="flex items-center justify-between gap-3 rounded-lg border bg-card p-4">
                <div className="space-y-0.5">
                  <div className="text-sm font-medium flex items-center gap-2">
                    <Layers className="size-4 text-primary" />
                    Only cards I'm still learning
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Focus your review on cards marked as still learning ({stillLearningCount}{' '}
                    available)
                  </div>
                </div>
                <Switch
                  checked={onlyStillLearning}
                  onCheckedChange={handleToggleFilter}
                  aria-label="Only show cards I'm still learning"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

// ===== Scope Selector =====

interface ScopeSelectorProps {
  tree: ReturnType<typeof useAppStore.getState>['tree']
  questions: Question[]
  subject: string | null
  grade: string | null
  unit: string | null
  setFlashcard: (s: string | null, g: string | null, u: string | null) => void
  onStart: (s: string, g: string | null, u: string | null) => void
  onExit: () => void
}

function ScopeSelector({
  tree,
  questions,
  subject,
  grade,
  unit,
  setFlashcard,
  onStart,
  onExit,
}: ScopeSelectorProps) {
  // Per-subject / per-grade / per-unit flashcard counts
  const counts = React.useMemo(() => {
    const bySubject = new Map<string, number>()
    const bySubjectGrade = new Map<string, number>()
    const bySubjectGradeUnit = new Map<string, number>()
    for (const q of questions) {
      if (!getFlashcardSides(q)) continue
      bySubject.set(q.subject, (bySubject.get(q.subject) || 0) + 1)
      const sgKey = `${q.subject}::${q.grade}`
      bySubjectGrade.set(sgKey, (bySubjectGrade.get(sgKey) || 0) + 1)
      const sguKey = `${q.subject}::${q.grade}::${q.unit}`
      bySubjectGradeUnit.set(sguKey, (bySubjectGradeUnit.get(sguKey) || 0) + 1)
    }
    return { bySubject, bySubjectGrade, bySubjectGradeUnit }
  }, [questions])

  const handleBack = React.useCallback(() => {
    if (subject && grade) setFlashcard(subject, null, null)
    else if (subject) setFlashcard(null, null, null)
    else onExit()
  }, [subject, grade, setFlashcard, onExit])

  // Level 1: subjects
  if (!subject) {
    return (
      <div className="min-h-screen bg-background">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
          <TopBar title="Flashcards" subtitle="Pick a subject to start studying" onBack={onExit} />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {tree.length === 0 ? (
              <Card className="col-span-full p-8 text-center text-muted-foreground">
                No subjects available. Upload a question pack to get started.
              </Card>
            ) : (
              tree.map((node) => {
                const style = getSubjectStyle(node.subject)
                const count = counts.bySubject.get(node.subject) || 0
                const disabled = count === 0
                return (
                  <motion.button
                    key={node.subject}
                    whileHover={disabled ? undefined : { y: -2 }}
                    whileTap={disabled ? undefined : { scale: 0.98 }}
                    onClick={() => !disabled && setFlashcard(node.subject, null, null)}
                    disabled={disabled}
                    className={cn(
                      'text-left rounded-xl border bg-card p-5 transition-all',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                      style.ring,
                      disabled && 'opacity-50 cursor-not-allowed',
                    )}
                  >
                    <div
                      className={cn(
                        'flex size-12 items-center justify-center rounded-lg mb-3',
                        style.bg,
                      )}
                    >
                      <style.Icon className={cn('size-6', style.fg)} />
                    </div>
                    <div className="font-semibold text-base">{node.subject}</div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {count} {count === 1 ? 'flashcard' : 'flashcards'} · {node.grades.length}{' '}
                      {node.grades.length === 1 ? 'grade' : 'grades'}
                    </div>
                  </motion.button>
                )
              })
            )}
          </div>
        </div>
      </div>
    )
  }

  // Level 2: grades (+ "All units in subject")
  if (subject && !grade) {
    const node = tree.find((n) => n.subject === subject)
    const subjectCount = counts.bySubject.get(subject) || 0
    return (
      <div className="min-h-screen bg-background">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
          <ScopeTopBar
            crumbs={[
              { label: 'Flashcards', onClick: () => setFlashcard(null, null, null) },
              { label: subject },
            ]}
            onBack={() => setFlashcard(null, null, null)}
          />

          {/* "All units" CTA */}
          <Card
            className={cn(
              'p-5 border-primary/30 bg-gradient-to-br from-primary/10 to-transparent',
              'cursor-pointer transition-all hover:shadow-md hover:border-primary/50',
            )}
            role="button"
            tabIndex={0}
            onClick={() => subjectCount > 0 && onStart(subject, null, null)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                if (subjectCount > 0) onStart(subject, null, null)
              }
            }}
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-lg bg-primary/15">
                  <Library className="size-5 text-primary" />
                </div>
                <div>
                  <div className="font-semibold">All units in {subject}</div>
                  <div className="text-xs text-muted-foreground">
                    Study every flashcard across {subjectCount} {subjectCount === 1 ? 'card' : 'cards'}
                  </div>
                </div>
              </div>
              <ChevronRight className="size-5 text-muted-foreground" />
            </div>
          </Card>

          {/* Grade list */}
          <div className="space-y-3">
            <div className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
              Or pick a grade
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {node?.grades.map((g) => {
                const count = counts.bySubjectGrade.get(`${subject}::${g.grade}`) || 0
                const disabled = count === 0
                return (
                  <motion.button
                    key={g.grade}
                    whileHover={disabled ? undefined : { y: -2 }}
                    whileTap={disabled ? undefined : { scale: 0.98 }}
                    onClick={() => !disabled && setFlashcard(subject, g.grade, null)}
                    disabled={disabled}
                    className={cn(
                      'text-left rounded-xl border bg-card p-4 transition-all',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                      'hover:border-primary/40 hover:shadow-sm',
                      disabled && 'opacity-50 cursor-not-allowed',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-base">Grade {g.grade}</div>
                      <Badge variant="outline" className="text-xs">
                        {count}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {g.units.length} {g.units.length === 1 ? 'unit' : 'units'}
                    </div>
                  </motion.button>
                )
              }) ?? (
                <Card className="p-6 text-center text-muted-foreground col-span-full">
                  No grades found for {subject}.
                </Card>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Level 3: units (+ "All units in subject+grade")
  if (subject && grade && !unit) {
    const node = tree.find((n) => n.subject === subject)
    const gradeNode = node?.grades.find((g) => g.grade === grade)
    const gradeCount = counts.bySubjectGrade.get(`${subject}::${grade}`) || 0
    return (
      <div className="min-h-screen bg-background">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
          <ScopeTopBar
            crumbs={[
              { label: 'Flashcards', onClick: () => setFlashcard(null, null, null) },
              { label: subject, onClick: () => setFlashcard(subject, null, null) },
              { label: `Grade ${grade}` },
            ]}
            onBack={() => setFlashcard(subject, null, null)}
          />

          {/* "All units in grade" CTA */}
          <Card
            className={cn(
              'p-5 border-primary/30 bg-gradient-to-br from-primary/10 to-transparent',
              'cursor-pointer transition-all hover:shadow-md hover:border-primary/50',
            )}
            role="button"
            tabIndex={0}
            onClick={() => gradeCount > 0 && onStart(subject, grade, null)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                if (gradeCount > 0) onStart(subject, grade, null)
              }
            }}
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-lg bg-primary/15">
                  <Library className="size-5 text-primary" />
                </div>
                <div>
                  <div className="font-semibold">All units in {subject} · Grade {grade}</div>
                  <div className="text-xs text-muted-foreground">
                    {gradeCount} {gradeCount === 1 ? 'flashcard' : 'flashcards'} across this grade
                  </div>
                </div>
              </div>
              <ChevronRight className="size-5 text-muted-foreground" />
            </div>
          </Card>

          {/* Unit list */}
          <div className="space-y-3">
            <div className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
              Or pick a unit
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {gradeNode?.units.map((u) => {
                const count = counts.bySubjectGradeUnit.get(`${subject}::${grade}::${u.unit}`) || 0
                const disabled = count === 0
                return (
                  <motion.button
                    key={u.unit}
                    whileHover={disabled ? undefined : { y: -2 }}
                    whileTap={disabled ? undefined : { scale: 0.98 }}
                    onClick={() => !disabled && onStart(subject, grade, u.unit)}
                    disabled={disabled}
                    className={cn(
                      'text-left rounded-xl border bg-card p-4 transition-all',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                      'hover:border-primary/40 hover:shadow-sm',
                      disabled && 'opacity-50 cursor-not-allowed',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-medium text-sm line-clamp-2">{u.unit}</div>
                      <Badge variant="outline" className="text-xs shrink-0">
                        {count}
                      </Badge>
                    </div>
                  </motion.button>
                )
              }) ?? (
                <Card className="p-6 text-center text-muted-foreground col-span-full">
                  No units found for {subject} · Grade {grade}.
                </Card>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Fallback: subject + grade + unit set but not studying — start studying
  // (this shouldn't typically happen, but just in case)
  return null
}

// ===== Top bar helpers =====

function TopBar({
  title,
  subtitle,
  onBack,
}: {
  title: string
  subtitle: string
  onBack: () => void
}) {
  return (
    <div className="flex items-start gap-3">
      <Button
        variant="ghost"
        size="icon"
        className="size-11 shrink-0"
        onClick={onBack}
        aria-label="Back"
      >
        <ArrowLeft className="size-5" />
      </Button>
      <div className="space-y-1 pt-1.5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
          <GraduationCap className="size-7 text-primary" />
          {title}
        </h1>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  )
}

function ScopeTopBar({
  crumbs,
  onBack,
}: {
  crumbs: { label: string; onClick?: () => void }[]
  onBack: () => void
}) {
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="ghost"
        size="icon"
        className="size-11 shrink-0"
        onClick={onBack}
        aria-label="Back"
      >
        <ArrowLeft className="size-5" />
      </Button>
      <Breadcrumb>
        <BreadcrumbList className="text-xs sm:text-sm">
          {crumbs.map((c, i) => (
            <React.Fragment key={i}>
              {i > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem>
                {c.onClick ? (
                  <BreadcrumbLink
                    asChild
                    className="cursor-pointer"
                  >
                    <button
                      type="button"
                      onClick={c.onClick}
                      className="text-left"
                    >
                      {c.label}
                    </button>
                  </BreadcrumbLink>
                ) : (
                  <BreadcrumbPage className="font-medium">{c.label}</BreadcrumbPage>
                )}
              </BreadcrumbItem>
            </React.Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  )
}

// ===== Completion summary =====

function CompletionSummary({
  total,
  knowIt,
  stillLearning,
  onRestart,
  onBackToScope,
}: {
  total: number
  knowIt: number
  stillLearning: number
  onRestart: () => void
  onBackToScope: () => void
}) {
  const pct = total > 0 ? Math.round((knowIt / total) * 100) : 0
  return (
    <Card className="p-6 sm:p-8 space-y-6 text-center">
      <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-success/15">
        <CheckCircle2 className="size-8 text-success" />
      </div>
      <div className="space-y-1">
        <h2 className="text-2xl font-bold">Deck complete!</h2>
        <p className="text-sm text-muted-foreground">
          You reviewed all {total} {total === 1 ? 'card' : 'cards'} in this deck.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
        <div className="rounded-lg border bg-card p-3 space-y-1">
          <div className="text-2xl font-bold text-success">{knowIt}</div>
          <div className="text-xs text-muted-foreground">Know it</div>
        </div>
        <div className="rounded-lg border bg-card p-3 space-y-1">
          <div className="text-2xl font-bold text-destructive">{stillLearning}</div>
          <div className="text-xs text-muted-foreground">Still learning</div>
        </div>
        <div className="rounded-lg border bg-card p-3 space-y-1">
          <div className="text-2xl font-bold text-primary">{pct}%</div>
          <div className="text-xs text-muted-foreground">Mastery</div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
        <Button variant="outline" className="h-11" onClick={onBackToScope}>
          Change scope
        </Button>
        <Button className="h-11" onClick={onRestart}>
          <RotateCw className="size-4" /> Restart deck
        </Button>
      </div>
    </Card>
  )
}
