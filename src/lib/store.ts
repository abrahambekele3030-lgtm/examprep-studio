'use client'

import { create } from 'zustand'
import type {
  Question,
  Bookmark,
  QuestionAttempt,
  QuestionNote,
  FlashcardProgress,
  ExamSession,
  SrsSchedule,
  RepairReport,
  Settings,
  ViewName,
  PracticeSessionConfig,
  Difficulty,
  BloomLevel,
  McqType,
} from './types'
import * as idb from './idb-store'

// ===== Indices and helpers =====

export interface TreeNode {
  subject: string
  grades: {
    grade: string
    units: {
      unit: string
      count: number
    }[]
    count: number
  }[]
  count: number
}

export interface AppState {
  // Lifecycle
  hydrated: boolean
  hasData: boolean

  // Data
  questions: Question[]
  questionsById: Map<string, Question>
  tree: TreeNode[]
  report: RepairReport | null

  // View routing
  view: ViewName
  viewParams: Record<string, unknown>

  // Practice
  practiceSession: PracticeSessionConfig | null
  practiceIndex: number
  practiceSelectedAnswer: string | null
  practiceSubmitted: boolean
  practiceShowHint: boolean
  practiceExplanationTier: 'beginner' | 'intermediate' | 'advanced'

  // Exam
  examSession: ExamSession | null
  examSelectedAnswer: string | null
  examIndex: number

  // Browse
  browseSubject: string | null
  browseGrade: string | null
  browseUnit: string | null

  // Search
  searchQuery: string
  searchFilters: {
    subjects: string[]
    grades: string[]
    difficulties: Difficulty[]
    bloomLevels: BloomLevel[]
    mcqTypes: McqType[]
    units: string[]
  }

  // Flashcards
  flashcardSubject: string | null
  flashcardGrade: string | null
  flashcardUnit: string | null
  flashcardIndex: number
  flashcardFlipped: boolean

  // User data
  bookmarks: Map<string, Bookmark>
  notes: Map<string, QuestionNote>
  attempts: QuestionAttempt[]
  flashcardProgress: Map<string, FlashcardProgress>
  examSessions: ExamSession[]
  srs: Map<string, SrsSchedule>
  settings: Settings

  // Loading
  loading: boolean
  loadingStage: string
  loadingProgress: number

  // Actions
  hydrate: () => Promise<void>
  setData: (questions: Question[], report: RepairReport) => Promise<void>
  clearData: () => Promise<void>
  setView: (view: ViewName, params?: Record<string, unknown>) => void

  // Practice actions
  startPractice: (config: PracticeSessionConfig) => void
  endPractice: () => void
  practiceSelect: (answer: string | null) => void
  practiceSubmit: () => void
  practiceNext: () => void
  practicePrev: () => void
  practiceToggleHint: () => void
  practiceSetTier: (tier: 'beginner' | 'intermediate' | 'advanced') => void

  // Exam actions
  startExam: (session: ExamSession) => void
  endExam: (attempts: QuestionAttempt[], score: number) => Promise<void>
  examSelect: (answer: string | null) => void
  examNext: () => void
  examPrev: () => void
  examSetIndex: (i: number) => void

  // Browse actions
  setBrowse: (subject: string | null, grade: string | null, unit: string | null) => void

  // Search actions
  setSearchQuery: (q: string) => void
  setSearchFilters: (f: Partial<AppState['searchFilters']>) => void
  clearSearchFilters: () => void

  // Flashcard actions
  setFlashcard: (subject: string | null, grade: string | null, unit: string | null) => void
  flashcardNext: () => void
  flashcardPrev: () => void
  flashcardFlip: () => void
  flashcardMark: (status: 'know_it' | 'still_learning', cardKey: string, questionId: string) => Promise<void>

  // User data actions
  toggleBookmark: (q: Question) => Promise<void>
  isBookmarked: (questionId: string) => boolean
  setNote: (questionId: string, subject: string, text: string) => Promise<void>
  recordAttempt: (attempt: QuestionAttempt) => Promise<void>
  updateSrs: (questionId: string, correct: boolean) => Promise<void>
  updateSettings: (s: Partial<Settings>) => Promise<void>

  // Helpers
  getQuestion: (id: string) => Question | undefined
  filterQuestions: (qs: Question[]) => Question[]
}

function buildTree(questions: Question[]): TreeNode[] {
  const subjectMap = new Map<string, Map<string, Map<string, number>>>()
  for (const q of questions) {
    if (!subjectMap.has(q.subject)) subjectMap.set(q.subject, new Map())
    const gradeMap = subjectMap.get(q.subject)!
    if (!gradeMap.has(q.grade)) gradeMap.set(q.grade, new Map())
    const unitMap = gradeMap.get(q.grade)!
    unitMap.set(q.unit, (unitMap.get(q.unit) || 0) + 1)
  }
  const tree: TreeNode[] = []
  for (const [subject, gradeMap] of subjectMap.entries()) {
    let subjectCount = 0
    const grades: TreeNode['grades'] = []
    for (const [grade, unitMap] of gradeMap.entries()) {
      let gradeCount = 0
      const units: TreeNode['grades'][0]['units'] = []
      for (const [unit, count] of unitMap.entries()) {
        units.push({ unit, count })
        gradeCount += count
      }
      units.sort((a, b) => naturalUnitSort(a.unit, b.unit))
      grades.push({ grade, units, count: gradeCount })
      subjectCount += gradeCount
    }
    grades.sort((a, b) => a.grade.localeCompare(b.grade, undefined, { numeric: true }))
    tree.push({ subject, grades, count: subjectCount })
  }
  tree.sort((a, b) => a.subject.localeCompare(b.subject))
  return tree
}

// Natural sort for unit names like "Unit 1", "Unit 2", "Unit 10", "Unit 1'"
function naturalUnitSort(a: string, b: string): number {
  const an = parseInt(a.replace(/[^0-9]/g, ''), 10) || 0
  const bn = parseInt(b.replace(/[^0-9]/g, ''), 10) || 0
  if (an !== bn) return an - bn
  // Secondary: units with ' (prime) come right after their base
  return a.localeCompare(b)
}

let attemptCounter = 0

export const useAppStore = create<AppState>((set, get) => ({
  hydrated: false,
  hasData: false,
  questions: [],
  questionsById: new Map(),
  tree: [],
  report: null,

  view: 'upload',
  viewParams: {},

  practiceSession: null,
  practiceIndex: 0,
  practiceSelectedAnswer: null,
  practiceSubmitted: false,
  practiceShowHint: false,
  practiceExplanationTier: 'intermediate',

  examSession: null,
  examSelectedAnswer: null,
  examIndex: 0,

  browseSubject: null,
  browseGrade: null,
  browseUnit: null,

  searchQuery: '',
  searchFilters: {
    subjects: [],
    grades: [],
    difficulties: [],
    bloomLevels: [],
    mcqTypes: [],
    units: [],
  },

  flashcardSubject: null,
  flashcardGrade: null,
  flashcardUnit: null,
  flashcardIndex: 0,
  flashcardFlipped: false,

  bookmarks: new Map(),
  notes: new Map(),
  attempts: [],
  flashcardProgress: new Map(),
  examSessions: [],
  srs: new Map(),
  settings: {
    theme: 'system',
    defaultExplanationTier: 'intermediate',
    keyboardShortcutsEnabled: true,
    defaultExamTimeMin: 30,
  },

  loading: false,
  loadingStage: '',
  loadingProgress: 0,

  hydrate: async () => {
    if (get().hydrated) return
    try {
      const [questions, report, bookmarks, notes, attempts, flashcardProgress, examSessions, srs, settings] =
        await Promise.all([
          idb.getAllQuestions(),
          idb.getRepairReport(),
          idb.getAllBookmarks(),
          idb.getAllNotes(),
          idb.getAllAttempts(),
          idb.getAllFlashcardProgress(),
          idb.getAllExamSessions(),
          idb.getAllSrs(),
          idb.getSettings(),
        ])

      const questionsById = new Map<string, Question>()
      for (const q of questions) questionsById.set(q.question_id, q)
      const tree = buildTree(questions)
      const bookmarksMap = new Map<string, Bookmark>()
      for (const b of bookmarks) bookmarksMap.set(b.questionId, b)
      const notesMap = new Map<string, QuestionNote>()
      for (const n of notes) notesMap.set(n.questionId, n)
      const flashMap = new Map<string, FlashcardProgress>()
      for (const f of flashcardProgress) flashMap.set(f.cardKey, f)
      const srsMap = new Map<string, SrsSchedule>()
      for (const s of srs) srsMap.set(s.questionId, s)

      set({
        hydrated: true,
        hasData: questions.length > 0,
        questions,
        questionsById,
        tree,
        report: report || null,
        bookmarks: bookmarksMap,
        notes: notesMap,
        attempts,
        flashcardProgress: flashMap,
        examSessions,
        srs: srsMap,
        settings,
        view: questions.length > 0 ? 'dashboard' : 'upload',
      })
    } catch (e) {
      console.error('Hydration failed:', e)
      set({ hydrated: true })
    }
  },

  setData: async (questions, report) => {
    const questionsById = new Map<string, Question>()
    for (const q of questions) questionsById.set(q.question_id, q)
    const tree = buildTree(questions)
    // NOTE: do NOT change `view` here — the upload flow's QualityDashboard
    // is still rendered inside UploadFlow (which requires view === 'upload'
    // or !hasData). The QualityDashboard's "Continue" button calls
    // setView('dashboard') to transition to the main app.
    set({
      questions,
      questionsById,
      tree,
      report,
      hasData: questions.length > 0,
      browseSubject: null,
      browseGrade: null,
      browseUnit: null,
    })
  },

  clearData: async () => {
    await idb.clearAllData()
    set({
      questions: [],
      questionsById: new Map(),
      tree: [],
      report: null,
      hasData: false,
      view: 'upload',
      bookmarks: new Map(),
      notes: new Map(),
      attempts: [],
      flashcardProgress: new Map(),
      examSessions: [],
      srs: new Map(),
      practiceSession: null,
      examSession: null,
    })
  },

  setView: (view, params = {}) => {
    set({ view, viewParams: params })
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  },

  startPractice: (config) => {
    const ids = config.shuffle ? shuffleArray(config.questionIds) : config.questionIds
    set({
      practiceSession: { ...config, questionIds: ids },
      practiceIndex: 0,
      practiceSelectedAnswer: null,
      practiceSubmitted: false,
      practiceShowHint: false,
      practiceExplanationTier: get().settings.defaultExplanationTier,
      view: 'practice',
    })
  },

  endPractice: () => {
    set({
      practiceSession: null,
      practiceIndex: 0,
      practiceSelectedAnswer: null,
      practiceSubmitted: false,
      practiceShowHint: false,
      view: 'dashboard',
    })
  },

  practiceSelect: (answer) => {
    if (get().practiceSubmitted) return
    set({ practiceSelectedAnswer: answer })
  },

  practiceSubmit: () => {
    const state = get()
    if (state.practiceSubmitted || !state.practiceSession) return
    const questionId = state.practiceSession.questionIds[state.practiceIndex]
    const q = state.questionsById.get(questionId)
    if (!q) return
    const selected = state.practiceSelectedAnswer
    if (!selected) return
    const correct = selected === q.correct_answer
    const attempt: QuestionAttempt = {
      questionId,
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
      timeSpentMs: 0,
      examSessionId: null,
    }
    void get().recordAttempt(attempt)
    void get().updateSrs(questionId, correct)
    set({ practiceSubmitted: true })
  },

  practiceNext: () => {
    const state = get()
    if (!state.practiceSession) return
    const next = state.practiceIndex + 1
    if (next >= state.practiceSession.questionIds.length) {
      set({ view: 'dashboard' })
      return
    }
    set({
      practiceIndex: next,
      practiceSelectedAnswer: null,
      practiceSubmitted: false,
      practiceShowHint: false,
    })
  },

  practicePrev: () => {
    const state = get()
    if (!state.practiceSession) return
    const prev = Math.max(0, state.practiceIndex - 1)
    set({
      practiceIndex: prev,
      practiceSelectedAnswer: null,
      practiceSubmitted: false,
      practiceShowHint: false,
    })
  },

  practiceToggleHint: () => set((s) => ({ practiceShowHint: !s.practiceShowHint })),
  practiceSetTier: (tier) => set({ practiceExplanationTier: tier }),

  startExam: (session) => {
    set({
      examSession: session,
      examIndex: 0,
      examSelectedAnswer: null,
      view: 'exam',
    })
  },

  endExam: async (attempts, score) => {
    const state = get()
    if (!state.examSession) return
    const completed: ExamSession = {
      ...state.examSession,
      completedAt: Date.now(),
      attempts,
      score,
    }
    await idb.saveExamSession(completed)
    // Record attempts
    for (const a of attempts) {
      await idb.addAttempt({ ...a, id: `exam_${Date.now()}_${attemptCounter++}` })
      await get().updateSrs(a.questionId, a.correct)
    }
    set({
      examSession: null,
      examSessions: [completed, ...state.examSessions],
      view: 'exam-results',
      viewParams: { session: completed },
    })
  },

  examSelect: (answer) => {
    if (!get().examSession) return
    set({ examSelectedAnswer: answer })
  },

  examNext: () => {
    const state = get()
    if (!state.examSession) return
    set({ examIndex: Math.min(state.examSession.questionCount - 1, state.examIndex + 1), examSelectedAnswer: null })
  },

  examPrev: () => {
    const state = get()
    if (!state.examSession) return
    set({ examIndex: Math.max(0, state.examIndex - 1), examSelectedAnswer: null })
  },

  examSetIndex: (i) => set({ examIndex: i, examSelectedAnswer: null }),

  setBrowse: (subject, grade, unit) => {
    set({ browseSubject: subject, browseGrade: grade, browseUnit: unit })
  },

  setSearchQuery: (q) => set({ searchQuery: q }),
  setSearchFilters: (f) => set((s) => ({ searchFilters: { ...s.searchFilters, ...f } })),
  clearSearchFilters: () =>
    set({
      searchFilters: {
        subjects: [],
        grades: [],
        difficulties: [],
        bloomLevels: [],
        mcqTypes: [],
        units: [],
      },
    }),

  setFlashcard: (subject, grade, unit) => {
    set({
      flashcardSubject: subject,
      flashcardGrade: grade,
      flashcardUnit: unit,
      flashcardIndex: 0,
      flashcardFlipped: false,
    })
  },

  flashcardNext: () => set((s) => ({ flashcardFlipped: false, flashcardIndex: s.flashcardIndex + 1 })),
  flashcardPrev: () => set((s) => ({ flashcardFlipped: false, flashcardIndex: Math.max(0, s.flashcardIndex - 1) })),
  flashcardFlip: () => set((s) => ({ flashcardFlipped: !s.flashcardFlipped })),

  flashcardMark: async (status, cardKey, questionId) => {
    const progress: FlashcardProgress = {
      cardKey,
      questionId,
      status,
      lastReviewed: Date.now(),
    }
    await idb.setFlashcardProgress(progress)
    set((s) => {
      const m = new Map(s.flashcardProgress)
      m.set(cardKey, progress)
      return { flashcardProgress: m }
    })
  },

  toggleBookmark: async (q) => {
    const state = get()
    const m = new Map(state.bookmarks)
    if (m.has(q.question_id)) {
      m.delete(q.question_id)
      await idb.removeBookmark(q.question_id)
    } else {
      const b: Bookmark = {
        questionId: q.question_id,
        subject: q.subject,
        grade: q.grade,
        unit: q.unit,
        addedAt: Date.now(),
      }
      m.set(q.question_id, b)
      await idb.addBookmark(b)
    }
    set({ bookmarks: m })
  },

  isBookmarked: (questionId) => get().bookmarks.has(questionId),

  setNote: async (questionId, subject, text) => {
    const state = get()
    const m = new Map(state.notes)
    if (!text.trim()) {
      m.delete(questionId)
      await idb.deleteNote(questionId)
    } else {
      const note: QuestionNote = {
        questionId,
        subject,
        text,
        updatedAt: Date.now(),
      }
      m.set(questionId, note)
      await idb.setNote(note)
    }
    set({ notes: m })
  },

  recordAttempt: async (attempt) => {
    const id = `practice_${Date.now()}_${attemptCounter++}`
    await idb.addAttempt({ ...attempt, id })
    set((s) => ({ attempts: [...s.attempts, attempt] }))
  },

  updateSrs: async (questionId, correct) => {
    const state = get()
    const existing = state.srs.get(questionId)
    let newSchedule: SrsSchedule
    if (correct) {
      const consec = (existing?.consecutiveCorrect || 0) + 1
      // 1, 3, 7, 14, 30 days
      const intervals = [1, 3, 7, 14, 30]
      const intervalDays = intervals[Math.min(consec - 1, intervals.length - 1)]
      newSchedule = {
        questionId,
        consecutiveCorrect: consec,
        intervalDays,
        dueDate: Date.now() + intervalDays * 86400000,
        lastReviewed: Date.now(),
      }
    } else {
      newSchedule = {
        questionId,
        consecutiveCorrect: 0,
        intervalDays: 1,
        dueDate: Date.now() + 86400000,
        lastReviewed: Date.now(),
      }
    }
    await idb.putSrs(newSchedule)
    set((s) => {
      const m = new Map(s.srs)
      m.set(questionId, newSchedule)
      return { srs: m }
    })
  },

  updateSettings: async (partial) => {
    const state = get()
    const newSettings = { ...state.settings, ...partial }
    await idb.saveSettings(newSettings)
    set({ settings: newSettings })
  },

  getQuestion: (id) => get().questionsById.get(id),

  filterQuestions: (qs) => {
    const state = get()
    const { searchFilters } = state
    return qs.filter((q) => {
      if (searchFilters.subjects.length && !searchFilters.subjects.includes(q.subject)) return false
      if (searchFilters.grades.length && !searchFilters.grades.includes(q.grade)) return false
      if (searchFilters.difficulties.length && !searchFilters.difficulties.includes(q.difficulty_level)) return false
      if (searchFilters.bloomLevels.length && q.bloom_level && !searchFilters.bloomLevels.includes(q.bloom_level))
        return false
      if (searchFilters.mcqTypes.length && !searchFilters.mcqTypes.includes(q.mcq_type)) return false
      if (searchFilters.units.length && !searchFilters.units.includes(q.unit)) return false
      return true
    })
  },
}))

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
