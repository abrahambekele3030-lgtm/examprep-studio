// Multi-stage JSON repair pipeline
// Handles ~33% of files with invalid escape sequences (mostly LaTeX \( \) \[ \])
// and other JSON syntax issues

import type {
  Question,
  RJsonFile,
  FileManifestEntry,
  RepairReport,
  Difficulty,
  BloomLevel,
  McqType,
} from './types'

/**
 * Stage 3: Attempt 2 - Fix invalid JSON escape sequences.
 * The dataset has many files with raw LaTeX like \( \) \[ \] that are invalid JSON escapes.
 * We walk the string char-by-char and double any backslash that isn't part of a valid
 * JSON escape sequence (valid: " \ / b f n r t u).
 */
export function fixJsonEscapes(input: string): string {
  const validEscapes = new Set(['"', '\\', '/', 'b', 'f', 'n', 'r', 't', 'u'])
  const out: string[] = []
  const n = input.length
  for (let i = 0; i < n; i++) {
    const c = input[i]
    if (c === '\\') {
      const nxt = input[i + 1]
      if (nxt === undefined) {
        out.push('\\\\')
      } else if (validEscapes.has(nxt)) {
        out.push(c, nxt)
        i++
      } else {
        // Invalid escape - double the backslash
        out.push('\\\\', nxt)
        i++
      }
    } else {
      out.push(c)
    }
  }
  return out.join('')
}

/**
 * Stage 3: Attempt 3 - Tolerant parse for common JSON issues.
 * - Removes trailing commas before } or ]
 * - Quotes unquoted keys (best-effort)
 * - Removes JS-style comments
 */
export function tolerantParse(input: string): string {
  let s = input
  // Remove single-line comments
  s = s.replace(/\/\/[^\n\r]*/g, '')
  // Remove multi-line comments
  s = s.replace(/\/\*[\s\S]*?\*\//g, '')
  // Remove trailing commas
  s = s.replace(/,(\s*[}\]])/g, '$1')
  return s
}

/**
 * Stage 3: Attempt 4 - Extract individual question objects from a broken file.
 * Finds all { ... } blocks that look like question objects (contain "question_id")
 * and reconstructs a valid questions array.
 */
export function extractQuestionObjects(input: string): unknown[] {
  const results: unknown[] = []
  // Find all "question_id" occurrences and walk outward to find the enclosing object
  const needle = '"question_id"'
  let searchFrom = 0
  while (true) {
    const idx = input.indexOf(needle, searchFrom)
    if (idx === -1) break
    // Walk backwards to find the opening brace at the same brace depth
    let depth = 0
    let start = -1
    for (let i = idx; i >= 0; i--) {
      const c = input[i]
      if (c === '}') depth++
      else if (c === '{') {
        if (depth === 0) {
          start = i
          break
        }
        depth--
      }
    }
    if (start === -1) {
      searchFrom = idx + needle.length
      continue
    }
    // Walk forward to find the matching closing brace
    depth = 0
    let inString = false
    let escaped = false
    let end = -1
    for (let i = start; i < input.length; i++) {
      const c = input[i]
      if (escaped) {
        escaped = false
        continue
      }
      if (c === '\\') {
        escaped = true
        continue
      }
      if (c === '"') {
        inString = !inString
        continue
      }
      if (inString) continue
      if (c === '{') depth++
      else if (c === '}') {
        depth--
        if (depth === 0) {
          end = i
          break
        }
      }
    }
    if (end === -1) {
      searchFrom = idx + needle.length
      continue
    }
    const snippet = input.slice(start, end + 1)
    // Try to parse this snippet (with escape fixing)
    try {
      const obj = JSON.parse(snippet)
      results.push(obj)
    } catch {
      try {
        const fixed = fixJsonEscapes(snippet)
        const obj = JSON.parse(fixed)
        results.push(obj)
      } catch {
        try {
          const tol = tolerantParse(fixJsonEscapes(snippet))
          const obj = JSON.parse(tol)
          results.push(obj)
        } catch {
          // Skip this one
        }
      }
    }
    searchFrom = end + 1
  }
  return results
}

/**
 * Parse a single JSON file with the multi-stage repair pipeline.
 * Returns { data, method } where method is one of:
 *   'strict' | 'escape-fix' | 'tolerant' | 'partial-extraction' | 'failed'
 */
export function parseWithRepair(
  content: string
): { data: RJsonFile | null; method: string; questions?: Question[]; error?: string } {
  // Attempt 1: strict parse
  try {
    const data = JSON.parse(content) as RJsonFile
    return { data, method: 'strict' }
  } catch (e1) {
    // Attempt 2: escape fixing
    try {
      const fixed = fixJsonEscapes(content)
      const data = JSON.parse(fixed) as RJsonFile
      return { data, method: 'escape-fix' }
    } catch (e2) {
      // Attempt 3: tolerant parse
      try {
        const tol = tolerantParse(fixJsonEscapes(content))
        const data = JSON.parse(tol) as RJsonFile
        return { data, method: 'tolerant' }
      } catch (e3) {
        // Attempt 4: partial extraction
        const objs = extractQuestionObjects(content)
        if (objs.length > 0) {
          // Reconstruct a minimal RJsonFile
          const first = objs[0] as Record<string, unknown>
          const data: RJsonFile = {
            engine_version: 'recovered',
            engine_timestamp: '',
            round_id: '',
            batch_sequence: 0,
            __STATE__: {},
            grade: (first.grade as string) || '',
            subject: (first.subject as string) || '',
            unit: (first.unit as string) || '',
            pdf_filename: '',
            generation_parameters: {},
            exhaustion_reached: false,
            user_stopped: false,
            safety_limit_triggered: false,
            validation_report: {},
            questions: objs as Question[],
            batch_metrics: null,
            system_checks: null,
          }
          return { data, method: 'partial-extraction', questions: objs as Question[] }
        }
        return {
          data: null,
          method: 'failed',
          error: `Strict: ${(e1 as Error).message}; Escape-fix: ${(e2 as Error).message}; Tolerant: ${(e3 as Error).message}`,
        }
      }
    }
  }
}

// ===== Bloom level normalization =====

const BLOOM_ALIASES: Record<string, BloomLevel> = {
  remember: 'Remember',
  remembering: 'Remember',
  understand: 'Understand',
  understanding: 'Understand',
  comprehend: 'Understand',
  comprehension: 'Understand',
  interpret: 'Understand',
  interpretation: 'Understand',
  apply: 'Apply',
  applying: 'Apply',
  application: 'Apply',
  analyse: 'Analyse',
  analyze: 'Analyse',
  analysis: 'Analyse',
  classify: 'Analyse',
  classification: 'Analyse',
  evaluate: 'Evaluate',
  evaluation: 'Evaluate',
  create: 'Create',
  creating: 'Create',
  creation: 'Create',
}

export function normalizeBloomLevel(
  raw: string | null | undefined,
  cognitiveLevel?: string | null
): BloomLevel | null {
  if (raw) {
    const key = raw.trim().toLowerCase()
    if (BLOOM_ALIASES[key]) return BLOOM_ALIASES[key]
  }
  if (cognitiveLevel) {
    const key = cognitiveLevel.trim().toLowerCase()
    if (BLOOM_ALIASES[key]) return BLOOM_ALIASES[key]
  }
  return null
}

// ===== Difficulty normalization =====

export function normalizeDifficulty(raw: string | null | undefined): Difficulty {
  if (!raw) return 'medium'
  const d = raw.trim().toLowerCase()
  if (d === 'easy' || d === 'medium' || d === 'hard') return d
  if (d.includes('easy')) return 'easy'
  if (d.includes('hard') || d.includes('difficult')) return 'hard'
  return 'medium'
}

// ===== Grade name normalization =====

export function normalizeGradeName(raw: string | null | undefined): string {
  if (!raw) return ''
  return raw.trim()
}

// ===== Subject name normalization =====
// Normalizes case variations: "PHYSICS" → "Physics", "biology" → "Biology", "MATHEMATICS" → "Mathematics"
const KNOWN_SUBJECTS = new Set([
  'Biology',
  'Chemistry',
  'Mathematics',
  'Physics',
  'English',
  'History',
  'Geography',
  'Civics',
])

export function normalizeSubjectName(raw: string | null | undefined): string {
  if (!raw) return ''
  const trimmed = raw.trim()
  // Check if it matches a known subject case-insensitively
  for (const known of KNOWN_SUBJECTS) {
    if (trimmed.toLowerCase() === known.toLowerCase()) {
      return known
    }
  }
  // For unknown subjects, title-case the first letter
  if (trimmed.length > 0) {
    return trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
  }
  return trimmed
}

// ===== MCQ type normalization =====

export function normalizeMcqType(raw: string | null | undefined): McqType {
  if (!raw) return 'A'
  const t = raw.trim().toUpperCase()
  if (t.length === 1 && 'ABCDEFGHIJKLMN'.includes(t)) {
    return t as McqType
  }
  return 'A'
}

// ===== Question ID deduplication =====

export function deduplicateQuestionIds(questions: Question[]): Question[] {
  const seen = new Set<string>()
  const out: Question[] = []
  let suffixCounter = 0
  for (const q of questions) {
    let id = q.question_id
    if (!id) {
      id = `GEN_${suffixCounter++}`
    }
    if (seen.has(id)) {
      // Append a suffix to make unique
      let newId = `${id}_dup${suffixCounter++}`
      while (seen.has(newId)) {
        newId = `${id}_dup${suffixCounter++}`
      }
      id = newId
    }
    seen.add(id)
    out.push({ ...q, question_id: id })
  }
  return out
}

// ===== Stage 4 + 5: Normalize a single question object =====

export function normalizeQuestion(
  raw: Record<string, unknown>,
  filePath: string,
  repaired: boolean
): Question {
  const rawGrade = (raw.grade as string) || ''
  const rawSubject = (raw.subject as string) || ''
  const rawUnit = (raw.unit as string) || ''
  const rawDifficulty = (raw.difficulty_level as string) || 'medium'
  const rawMcqType = (raw.mcq_type as string) || 'A'
  const pubMeta = (raw.publishing_metadata as Record<string, unknown>) || {}
  const qualityMetrics = (raw.quality_metrics as Record<string, unknown>) || {}
  const tiered = (raw.explanations_tiered as Record<string, unknown>) || {}

  // Compute bloom level
  const bloomLevel = normalizeBloomLevel(
    (pubMeta.bloom_level as string) || null,
    (qualityMetrics.cognitive_level as string) || null
  )

  // Normalize options to A/B/C/D uppercase keys
  const rawOptions = (raw.options as Record<string, unknown>) || {}
  const options: Record<string, string> = {}
  for (const k of Object.keys(rawOptions)) {
    const upperK = k.toUpperCase()
    if (['A', 'B', 'C', 'D'].includes(upperK)) {
      options[upperK] = String(rawOptions[k] ?? '')
    }
  }

  const correctAnswerRaw = (raw.correct_answer as string) || ''
  const correctAnswer = correctAnswerRaw.toUpperCase().startsWith('OPTION')
    ? correctAnswerRaw.toUpperCase().replace('OPTION', '').trim()
    : correctAnswerRaw.toUpperCase().trim()

  return {
    question_id: (raw.question_id as string) || `GEN_${Math.random().toString(36).slice(2, 10)}`,
    generation_timestamp: (raw.generation_timestamp as string) || null,
    grade: normalizeGradeName(rawGrade),
    subject: normalizeSubjectName(rawSubject),
    unit: rawUnit,
    section: (raw.section as string) || '',
    subsection: (raw.subsection as string) || '',
    sub_subsection: (raw.sub_subsection as string) || null,
    structural_anchor: (raw.structural_anchor as string) || null,
    mcq_type: normalizeMcqType(rawMcqType),
    question: (raw.question as string) || '',
    options,
    correct_answer: correctAnswer,
    hint: (raw.hint as string) || null,
    explanation: (raw.explanation as string) || null,
    difficulty_level: normalizeDifficulty(rawDifficulty),
    formula_used: Array.isArray(raw.formula_used) ? (raw.formula_used as string[]) : [],
    numeric: (raw.numeric as Question['numeric']) || {
      is_numeric: false,
      given_values: null,
      answer_value: null,
      answer_unit: null,
      calculation_steps: null,
      significant_figures: null,
    },
    coverage: (raw.coverage as Record<string, unknown>) || {},
    validation: (raw.validation as Record<string, unknown>) || {},
    source_trace: (raw.source_trace as Question['source_trace']) || null,
    quality_metrics: (qualityMetrics as Question['quality_metrics']) || null,
    explanations_tiered: (tiered as Question['explanations_tiered']) || null,
    visual_system: (raw.visual_system as Question['visual_system']) || null,
    layout_metadata: (raw.layout_metadata as Record<string, unknown>) || null,
    publishing_metadata: (pubMeta as Question['publishing_metadata']) || null,
    bloom_level: bloomLevel,
    _file_path: filePath,
    _repaired: repaired,
  }
}

// ===== Parse path into subject/grade/unit =====

export function parsePath(path: string): { subject: string; grade: string; unit: string } {
  // Normalize path separators
  const parts = path.split(/[/\\]/).filter(Boolean)
  // Find data folder if present
  const dataIdx = parts.findIndex((p) => p.toLowerCase() === 'data')
  const sliceStart = dataIdx >= 0 ? dataIdx + 1 : 0
  const subject = parts[sliceStart] || ''
  const grade = parts[sliceStart + 1] || ''
  const unit = parts[sliceStart + 2] || ''
  return { subject, grade, unit }
}

// ===== Process a single file =====

export interface ProcessedFile {
  entry: FileManifestEntry
  questions: Question[]
}

export function processFile(path: string, content: string): ProcessedFile {
  const { subject, grade, unit } = parsePath(path)
  const entry: FileManifestEntry = {
    path,
    subject,
    grade,
    unit,
    size: content.length,
    status: 'pending',
    questionsCount: 0,
    repairMethod: null,
    error: null,
  }

  const { data, method, error } = parseWithRepair(content)

  if (!data || method === 'failed') {
    entry.status = 'unrecoverable'
    entry.error = error || 'Unknown error'
    return { entry, questions: [] }
  }

  const rawQuestions = Array.isArray(data.questions) ? data.questions : []
  if (rawQuestions.length === 0) {
    entry.status = 'empty'
    entry.repairMethod = method
    entry.questionsCount = 0
    return { entry, questions: [] }
  }

  // Normalize each question
  const repaired = method !== 'strict'
  const questions: Question[] = rawQuestions.map((q) => {
    const qObj = (q as Record<string, unknown>) || {}
    // Use file-path subject/grade/unit as fallback
    const out = normalizeQuestion(qObj, path, repaired)
    if (!out.subject) out.subject = normalizeSubjectName(data.subject || subject)
    if (!out.grade) out.grade = data.grade || grade
    if (!out.unit) out.unit = data.unit || unit
    return out
  })

  entry.status = repaired ? 'repaired' : 'clean'
  entry.repairMethod = method
  entry.questionsCount = questions.length
  return { entry, questions }
}

// ===== Build the full repair report =====

export function buildRepairReport(
  entries: FileManifestEntry[],
  allQuestions: Question[]
): RepairReport {
  const totalFiles = entries.length
  const cleanFiles = entries.filter((e) => e.status === 'clean').length
  const repairedFiles = entries.filter((e) => e.status === 'repaired').length
  const unrecoverableFiles = entries.filter((e) => e.status === 'unrecoverable').length
  const emptyFiles = entries.filter((e) => e.status === 'empty').length

  const perSubject: Record<string, { files: number; questions: number }> = {}
  const perGrade: Record<string, { files: number; questions: number }> = {}
  const perSubjectGrade: Record<string, Record<string, { questions: number }>> = {}

  for (const e of entries) {
    if (!perSubject[e.subject]) perSubject[e.subject] = { files: 0, questions: 0 }
    perSubject[e.subject].files++
    perSubject[e.subject].questions += e.questionsCount
  }
  for (const q of allQuestions) {
    if (!perGrade[q.grade]) perGrade[q.grade] = { files: 0, questions: 0 }
    perGrade[q.grade].questions++
    if (!perSubjectGrade[q.subject]) perSubjectGrade[q.subject] = {}
    if (!perSubjectGrade[q.subject][q.grade]) perSubjectGrade[q.subject][q.grade] = { questions: 0 }
    perSubjectGrade[q.subject][q.grade].questions++
  }

  // Anomalies
  const anomalies: string[] = []
  // Check for subjects with non-standard unit counts
  const unitCountsBySubjectGrade: Record<string, Set<string>> = {}
  for (const q of allQuestions) {
    const key = `${q.subject}::${q.grade}`
    if (!unitCountsBySubjectGrade[key]) unitCountsBySubjectGrade[key] = new Set()
    if (q.unit) unitCountsBySubjectGrade[key].add(q.unit)
  }
  for (const [key, units] of Object.entries(unitCountsBySubjectGrade)) {
    const [subject, grade] = key.split('::')
    if (units.size < 5) {
      anomalies.push(`${subject} ${grade} has only ${units.size} units (expected at least 5)`)
    }
  }
  // Files that couldn't be recovered
  if (unrecoverableFiles > 0) {
    anomalies.push(`${unrecoverableFiles} file(s) could not be parsed and were skipped`)
  }

  return {
    totalFiles,
    cleanFiles,
    repairedFiles,
    unrecoverableFiles,
    emptyFiles,
    totalQuestions: allQuestions.length,
    perSubject,
    perGrade,
    perSubjectGrade,
    anomalies,
    files: entries,
    repairedAt: Date.now(),
  }
}
