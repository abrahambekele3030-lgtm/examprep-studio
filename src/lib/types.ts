// Core types for the ExamPrep platform

export type Difficulty = 'easy' | 'medium' | 'hard'

export type BloomLevel =
  | 'Remember'
  | 'Understand'
  | 'Apply'
  | 'Analyse'
  | 'Evaluate'
  | 'Create'

export type McqType = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J' | 'K' | 'L' | 'M' | 'N'

export interface McqTypeInfo {
  code: McqType
  format: string
  description: string
}

export const MCQ_TYPES: Record<McqType, McqTypeInfo> = {
  A: { code: 'A', format: 'Factual Recall', description: 'Direct recall of a fact or definition' },
  B: { code: 'B', format: 'Conceptual', description: 'Test understanding of concepts' },
  C: { code: 'C', format: 'Application', description: 'Apply knowledge to a new scenario' },
  D: { code: 'D', format: 'Analysis', description: 'Break down and analyze relationships' },
  E: { code: 'E', format: 'Numerical', description: 'Calculate a numerical answer' },
  F: { code: 'F', format: 'Formula-Based', description: 'Identify the correct formula or principle' },
  G: { code: 'G', format: 'Scenario', description: 'Apply physics/math to real-world scenario' },
  H: { code: 'H', format: 'Comparison', description: 'Compare two or more concepts' },
  I: { code: 'I', format: 'Classification', description: 'Classify items into categories' },
  J: { code: 'J', format: 'Cause & Effect', description: 'Identify causal relationships' },
  K: { code: 'K', format: 'Multi-Concept', description: 'Combining multiple concepts' },
  L: { code: 'L', format: 'Exception/Not', description: '"Which of the following is NOT..."' },
  M: { code: 'M', format: 'Matching', description: 'Match items between two sets' },
  N: { code: 'N', format: 'Sequence', description: 'Arrange in correct order' },
}

export interface NumericData {
  is_numeric: boolean
  given_values: Record<string, string> | null
  answer_value: string | null
  answer_unit: string | null
  calculation_steps: string[] | null
  significant_figures: number | null
}

export interface FormulaVariable {
  symbol: string
  meaning: string
  unit: string
}

export interface FormulaAnalysis {
  formula: string
  name: string
  variables: FormulaVariable[]
}

export interface ConceptMapNode {
  source: string
  relation: string
  target: string
}

export interface GlossaryEntry {
  term: string
  definition: string
  example_equation: string | null
  related_terms: string[]
}

export interface Flashcard {
  front: string
  back: string
}

export interface TieredExplanations {
  definition: string
  concept_summary: string
  beginner: string
  intermediate: string
  advanced: string
  worked_solution: string[]
  reasoning_steps: string[]
  formula_analysis: FormulaAnalysis[]
  misconceptions: string[]
  related_concepts: string[]
  revision_note: string
  glossary_entry: GlossaryEntry | null
  flashcard: Flashcard | null
  concept_map_nodes: ConceptMapNode[]
}

export interface VisualSystem {
  requires_visual: boolean
  visual_type: string | null
  visual_title: string | null
  visual_description: string | null
  rendering_engine: string | null
  geometry_spec: unknown
  graph_spec: unknown
  table_spec: unknown
  circuit_spec: unknown
  chemistry_spec: unknown
  biology_spec: unknown
  flowchart_spec: unknown
  number_line_spec: unknown
}

export interface PublishingMetadata {
  target_documents: string[]
  flashcard_deck: string | null
  flashcard_front: string | null
  flashcard_back: string | null
  glossary_term: string | null
  glossary_definition: string | null
  revision_note: string | null
  teacher_note: string | null
  bloom_level: string | null
  learning_objective_tag: string | null
  concept_map_nodes: ConceptMapNode[]
  workbook_section: string | null
  solution_manual_note: string | null
}

export interface QualityMetrics {
  stem_complexity_score: number
  distractor_quality_score: number
  cognitive_level: string
  exam_alignment_score: number
}

export interface SourceTrace {
  pdf_unit: string
  section_anchor: string
  subsection_anchor: string
  structural_element: string
  content_anchor: string
  page_hint: number | null
  concept_hash: string | null
}

export interface Question {
  question_id: string
  generation_timestamp: string | null
  grade: string
  subject: string
  unit: string
  section: string
  subsection: string
  sub_subsection: string | null
  structural_anchor: string | null
  mcq_type: McqType
  question: string
  options: Record<string, string>
  correct_answer: string
  hint: string | null
  explanation: string | null
  difficulty_level: Difficulty
  formula_used: string[]
  numeric: NumericData
  coverage: Record<string, unknown>
  validation: Record<string, unknown>
  source_trace: SourceTrace | null
  quality_metrics: QualityMetrics | null
  explanations_tiered: TieredExplanations | null
  visual_system: VisualSystem | null
  layout_metadata: Record<string, unknown> | null
  publishing_metadata: PublishingMetadata | null
  // Normalized fields (added by repair pipeline)
  bloom_level: BloomLevel | null
  // Internal metadata
  _file_path: string
  _repaired: boolean
}

export interface BatchMetrics {
  generation_time_ms: number
  average_question_quality: number
  type_distribution: Record<string, number>
  difficulty_distribution: Record<string, number>
  section_distribution: Record<string, number>
  tiered_explanation_word_counts: Record<string, number>
  visual_required_count: number
  flashcards_generated: number
  glossary_terms_generated: number
}

export interface RJsonFile {
  engine_version: string
  engine_timestamp: string
  round_id: string
  batch_sequence: number
  __STATE__: Record<string, unknown>
  grade: string
  subject: string
  unit: string
  pdf_filename: string
  generation_parameters: Record<string, unknown>
  exhaustion_reached: boolean
  user_stopped: boolean
  safety_limit_triggered: boolean
  validation_report: Record<string, unknown>
  questions: Question[]
  batch_metrics: BatchMetrics | null
  system_checks: Record<string, unknown> | null
}

export interface FileManifestEntry {
  path: string
  subject: string
  grade: string
  unit: string
  size: number
  status: 'pending' | 'clean' | 'repaired' | 'unrecoverable' | 'empty'
  questionsCount: number
  repairMethod: string | null
  error: string | null
}

export interface RepairReport {
  totalFiles: number
  cleanFiles: number
  repairedFiles: number
  unrecoverableFiles: number
  emptyFiles: number
  totalQuestions: number
  perSubject: Record<string, { files: number; questions: number }>
  perGrade: Record<string, { files: number; questions: number }>
  perSubjectGrade: Record<string, Record<string, { questions: number }>>
  anomalies: string[]
  files: FileManifestEntry[]
  repairedAt: number
}

// Progress tracking
export interface QuestionAttempt {
  questionId: string
  subject: string
  grade: string
  unit: string
  section: string
  difficulty: Difficulty
  bloomLevel: BloomLevel | null
  mcqType: McqType
  selectedAnswer: string
  correct: boolean
  timestamp: number
  timeSpentMs: number
  examSessionId: string | null
}

export interface Bookmark {
  questionId: string
  subject: string
  grade: string
  unit: string
  addedAt: number
}

export interface QuestionNote {
  questionId: string
  subject: string
  text: string
  updatedAt: number
}

export interface FlashcardProgress {
  cardKey: string
  questionId: string
  status: 'know_it' | 'still_learning' | null
  lastReviewed: number | null
}

export interface ExamSession {
  id: string
  startedAt: number
  completedAt: number | null
  durationMs: number
  subjects: string[]
  grades: string[]
  units: string[]
  questionCount: number
  attempts: QuestionAttempt[]
  score: number
  timeLimitMin: number | null
}

export interface SrsSchedule {
  questionId: string
  dueDate: number
  intervalDays: number
  consecutiveCorrect: number
  lastReviewed: number | null
}

export interface Settings {
  theme: 'light' | 'dark' | 'system'
  defaultExplanationTier: 'beginner' | 'intermediate' | 'advanced'
  keyboardShortcutsEnabled: boolean
  defaultExamTimeMin: number
}

export type ViewName =
  | 'upload'
  | 'dashboard'
  | 'browse'
  | 'practice'
  | 'exam'
  | 'exam-results'
  | 'flashcards'
  | 'glossary'
  | 'revision'
  | 'analytics'
  | 'search'
  | 'settings'
  | 'session-builder'

export interface PracticeSessionConfig {
  questionIds: string[]
  title: string
  shuffle: boolean
  timeLimitMin: number | null
  source: 'unit' | 'custom' | 'wrong' | 'srs' | 'random'
}
