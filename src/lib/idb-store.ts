// IndexedDB store for persisting questions, attempts, bookmarks, notes, etc.
import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type {
  Question,
  QuestionAttempt,
  Bookmark,
  QuestionNote,
  FlashcardProgress,
  ExamSession,
  SrsSchedule,
  RepairReport,
  Settings,
} from './types'

interface ExamPrepDB extends DBSchema {
  meta: {
    key: string
    value: { key: string; value: unknown; updatedAt: number }
  }
  questions: {
    key: string
    value: Question
    indexes: {
      'by-subject': string
      'by-grade': string
      'by-subject-grade': string
      'by-unit': string
      'by-difficulty': string
    }
  }
  attempts: {
    key: string
    value: QuestionAttempt & { id: string }
    indexes: {
      'by-question': string
      'by-timestamp': number
    }
  }
  bookmarks: {
    key: string
    value: Bookmark
    indexes: { 'by-subject': string }
  }
  notes: {
    key: string
    value: QuestionNote
  }
  flashcards: {
    key: string
    value: FlashcardProgress
  }
  examSessions: {
    key: string
    value: ExamSession
    indexes: { 'by-started': number }
  }
  srs: {
    key: string
    value: SrsSchedule
    indexes: { 'by-due': number }
  }
}

let dbPromise: Promise<IDBPDatabase<ExamPrepDB>> | null = null

export function getDB(): Promise<IDBPDatabase<ExamPrepDB>> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('IndexedDB is only available in the browser'))
  }
  if (!dbPromise) {
    dbPromise = openDB<ExamPrepDB>('examprep', 1, {
      upgrade(db) {
        // Meta store for arbitrary key-value
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' })
        }
        // Questions store
        if (!db.objectStoreNames.contains('questions')) {
          const store = db.createObjectStore('questions', { keyPath: 'question_id' })
          store.createIndex('by-subject', 'subject')
          store.createIndex('by-grade', 'grade')
          store.createIndex('by-subject-grade', ['subject', 'grade'])
          store.createIndex('by-unit', ['subject', 'grade', 'unit'])
          store.createIndex('by-difficulty', 'difficulty_level')
        }
        // Attempts
        if (!db.objectStoreNames.contains('attempts')) {
          const store = db.createObjectStore('attempts', { keyPath: 'id' })
          store.createIndex('by-question', 'questionId')
          store.createIndex('by-timestamp', 'timestamp')
        }
        // Bookmarks
        if (!db.objectStoreNames.contains('bookmarks')) {
          const store = db.createObjectStore('bookmarks', { keyPath: 'questionId' })
          store.createIndex('by-subject', 'subject')
        }
        // Notes
        if (!db.objectStoreNames.contains('notes')) {
          db.createObjectStore('notes', { keyPath: 'questionId' })
        }
        // Flashcards
        if (!db.objectStoreNames.contains('flashcards')) {
          db.createObjectStore('flashcards', { keyPath: 'cardKey' })
        }
        // Exam sessions
        if (!db.objectStoreNames.contains('examSessions')) {
          const store = db.createObjectStore('examSessions', { keyPath: 'id' })
          store.createIndex('by-started', 'startedAt')
        }
        // SRS schedules
        if (!db.objectStoreNames.contains('srs')) {
          const store = db.createObjectStore('srs', { keyPath: 'questionId' })
          store.createIndex('by-due', 'dueDate')
        }
      },
    })
  }
  return dbPromise
}

// ===== Meta (key-value) =====
export async function metaGet<T>(key: string): Promise<T | undefined> {
  const db = await getDB()
  const row = await db.get('meta', key)
  return row?.value as T | undefined
}

export async function metaSet(key: string, value: unknown): Promise<void> {
  const db = await getDB()
  await db.put('meta', { key, value, updatedAt: Date.now() })
}

export async function metaDelete(key: string): Promise<void> {
  const db = await getDB()
  await db.delete('meta', key)
}

// ===== Questions =====
export async function putQuestions(questions: Question[]): Promise<void> {
  const db = await getDB()
  const tx = db.transaction('questions', 'readwrite')
  await Promise.all(questions.map((q) => tx.store.put(q)))
  await tx.done
}

export async function getAllQuestions(): Promise<Question[]> {
  const db = await getDB()
  return db.getAll('questions')
}

export async function getQuestion(id: string): Promise<Question | undefined> {
  const db = await getDB()
  return db.get('questions', id)
}

export async function clearQuestions(): Promise<void> {
  const db = await getDB()
  await db.clear('questions')
}

// ===== Attempts =====
export async function addAttempt(attempt: QuestionAttempt & { id: string }): Promise<void> {
  const db = await getDB()
  await db.put('attempts', attempt)
}

export async function getAllAttempts(): Promise<(QuestionAttempt & { id: string })[]> {
  const db = await getDB()
  return db.getAll('attempts')
}

export async function getAttemptsForQuestion(questionId: string): Promise<(QuestionAttempt & { id: string })[]> {
  const db = await getDB()
  return db.getAllFromIndex('attempts', 'by-question', questionId)
}

// ===== Bookmarks =====
export async function addBookmark(b: Bookmark): Promise<void> {
  const db = await getDB()
  await db.put('bookmarks', b)
}

export async function removeBookmark(questionId: string): Promise<void> {
  const db = await getDB()
  await db.delete('bookmarks', questionId)
}

export async function getAllBookmarks(): Promise<Bookmark[]> {
  const db = await getDB()
  return db.getAll('bookmarks')
}

// ===== Notes =====
export async function setNote(note: QuestionNote): Promise<void> {
  const db = await getDB()
  await db.put('notes', note)
}

export async function getNote(questionId: string): Promise<QuestionNote | undefined> {
  const db = await getDB()
  return db.get('notes', questionId)
}

export async function getAllNotes(): Promise<QuestionNote[]> {
  const db = await getDB()
  return db.getAll('notes')
}

export async function deleteNote(questionId: string): Promise<void> {
  const db = await getDB()
  await db.delete('notes', questionId)
}

// ===== Flashcards =====
export async function setFlashcardProgress(p: FlashcardProgress): Promise<void> {
  const db = await getDB()
  await db.put('flashcards', p)
}

export async function getAllFlashcardProgress(): Promise<FlashcardProgress[]> {
  const db = await getDB()
  return db.getAll('flashcards')
}

// ===== Exam sessions =====
export async function saveExamSession(s: ExamSession): Promise<void> {
  const db = await getDB()
  await db.put('examSessions', s)
}

export async function getAllExamSessions(): Promise<ExamSession[]> {
  const db = await getDB()
  return db.getAllFromIndex('examSessions', 'by-started')
}

// ===== SRS =====
export async function getAllSrs(): Promise<SrsSchedule[]> {
  const db = await getDB()
  return db.getAll('srs')
}

export async function putSrs(s: SrsSchedule): Promise<void> {
  const db = await getDB()
  await db.put('srs', s)
}

// ===== Repair report =====
export async function saveRepairReport(r: RepairReport): Promise<void> {
  await metaSet('repairReport', r)
}

export async function getRepairReport(): Promise<RepairReport | undefined> {
  return metaGet<RepairReport>('repairReport')
}

// ===== Settings =====
const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  defaultExplanationTier: 'intermediate',
  keyboardShortcutsEnabled: true,
  defaultExamTimeMin: 30,
}

export async function getSettings(): Promise<Settings> {
  const s = await metaGet<Settings>('settings')
  return { ...DEFAULT_SETTINGS, ...(s || {}) }
}

export async function saveSettings(s: Settings): Promise<void> {
  await metaSet('settings', s)
}

// ===== Clear all data =====
export async function clearAllData(): Promise<void> {
  const db = await getDB()
  await Promise.all([
    db.clear('questions'),
    db.clear('attempts'),
    db.clear('bookmarks'),
    db.clear('notes'),
    db.clear('flashcards'),
    db.clear('examSessions'),
    db.clear('srs'),
    db.clear('meta'),
  ])
}
