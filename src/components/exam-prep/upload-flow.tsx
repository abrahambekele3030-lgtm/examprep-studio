'use client'

import * as React from 'react'
import { unzipSync } from 'fflate'
import { processFile, buildRepairReport, deduplicateQuestionIds } from '@/lib/json-repair'
import * as idb from '@/lib/idb-store'
import { useAppStore } from '@/lib/store'
import type { Question, RepairReport, FileManifestEntry } from '@/lib/types'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  Upload,
  FileArchive,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  FileJson,
  Sparkles,
  ShieldCheck,
} from 'lucide-react'
import { toast } from 'sonner'

type Stage = 'idle' | 'reading' | 'extracting' | 'scanning' | 'repairing' | 'indexing' | 'done' | 'error'

export function UploadFlow() {
  const [stage, setStage] = React.useState<Stage>('idle')
  const [progress, setProgress] = React.useState(0)
  const [stageLabel, setStageLabel] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const [dragOver, setDragOver] = React.useState(false)
  const [report, setReport] = React.useState<RepairReport | null>(null)
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const setData = useAppStore((s) => s.setData)
  const setView = useAppStore((s) => s.setView)

  const handleFile = React.useCallback(async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.zip')) {
      setError('The file you uploaded is not a valid ZIP archive. Please upload a .zip file.')
      setStage('error')
      toast.error('Invalid file type')
      return
    }
    setError(null)
    setStage('reading')
    setStageLabel('Reading ZIP file...')
    setProgress(5)
    try {
      const buf = await file.arrayBuffer()
      setStage('extracting')
      setStageLabel('Extracting ZIP archive...')
      setProgress(15)

      const files: { path: string; data: Uint8Array }[] = []
      try {
        const unzipped = unzipSync(new Uint8Array(buf), {
          filter: (f) => !f.name.endsWith('/'),
        })
        for (const [path, data] of Object.entries(unzipped)) {
          // Path traversal safety: skip absolute paths or ../
          if (path.startsWith('/') || path.includes('..')) continue
          files.push({ path, data })
        }
      } catch (e) {
        throw new Error(`Failed to extract ZIP: ${(e as Error).message}`)
      }

      if (files.length === 0) {
        throw new Error('The ZIP file is empty or could not be read.')
      }

      // Find JSON files
      setStage('scanning')
      setStageLabel('Scanning for JSON data files...')
      setProgress(25)
      const jsonFiles = files.filter((f) => f.path.toLowerCase().endsWith('.json'))
      if (jsonFiles.length === 0) {
        throw new Error(
          'Could not find any JSON files in the ZIP. Please check the file structure — there should be a "data" folder.'
        )
      }

      // Process each file
      setStage('repairing')
      setStageLabel('Running multi-stage JSON repair pipeline...')
      setProgress(30)
      const entries: FileManifestEntry[] = []
      const allQuestions: Question[] = []
      const total = jsonFiles.length
      for (let i = 0; i < total; i++) {
        const f = jsonFiles[i]
        const content = new TextDecoder('utf-8').decode(f.data)
        const { entry, questions } = processFile(f.path, content)
        entries.push(entry)
        allQuestions.push(...questions)
        if (i % 10 === 0 || i === total - 1) {
          setProgress(30 + Math.floor((i / total) * 55))
          setStageLabel(`Repairing JSON files... (${i + 1}/${total})`)
          // Yield to UI
          await new Promise((r) => setTimeout(r, 0))
        }
      }

      // Deduplicate
      setStage('indexing')
      setStageLabel('Deduplicating question IDs and building indices...')
      setProgress(88)
      const deduped = deduplicateQuestionIds(allQuestions)
      const repairReport = buildRepairReport(entries, deduped)

      // Persist to IndexedDB
      setStageLabel('Saving to IndexedDB...')
      setProgress(95)
      await idb.clearQuestions()
      await idb.putQuestions(deduped)
      await idb.saveRepairReport(repairReport)

      setReport(repairReport)
      setStage('done')
      setStageLabel('Done!')
      setProgress(100)

      // Push to global store
      await setData(deduped, repairReport)
      toast.success(
        `Loaded ${deduped.length} questions from ${entries.length} files (${repairReport.repairedFiles} repaired)`
      )
    } catch (e) {
      console.error('Upload error:', e)
      setError((e as Error).message || 'Failed to process ZIP file')
      setStage('error')
      toast.error('Upload failed')
    }
  }, [setData])

  const onDrop = React.useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setDragOver(false)
      const file = e.dataTransfer.files[0]
      if (file) void handleFile(file)
    },
    [handleFile]
  )

  const onFileChange = React.useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) void handleFile(file)
    },
    [handleFile]
  )

  // ===== Done state: show data quality dashboard =====
  if (stage === 'done' && report) {
    return <QualityDashboard report={report} onContinue={() => setView('dashboard')} onReupload={() => {
      setReport(null)
      setStage('idle')
      setProgress(0)
    }} />
  }

  const recoveryRate = report
    ? (report.totalQuestions / Math.max(1, report.totalFiles * 10)) * 100
    : 0

  return (
    <div className="min-h-screen flex flex-col bg-grid">
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-3xl">
          {/* Hero */}
          <div className="text-center mb-8 animate-fade-in">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 mb-4">
              <Sparkles className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-2">
              ExamPrep Studio
            </h1>
            <p className="text-muted-foreground text-base sm:text-lg max-w-xl mx-auto">
              Upload your MCQ dataset ZIP file to build a complete study platform — practice, exam
              simulation, flashcards, analytics, and more.
            </p>
          </div>

          {/* Upload card */}
          <Card className="p-6 sm:p-8 shadow-lg border-2">
            {stage === 'idle' || stage === 'error' ? (
              <>
                <div
                  onDragOver={(e) => {
                    e.preventDefault()
                    setDragOver(true)
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={onDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`relative cursor-pointer rounded-xl border-2 border-dashed transition-all p-8 sm:p-12 text-center ${
                    dragOver
                      ? 'border-primary bg-primary/5 scale-[1.01]'
                      : 'border-muted-foreground/30 hover:border-primary/50 hover:bg-muted/50'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".zip,application/zip,application/x-zip-compressed"
                    onChange={onFileChange}
                    className="sr-only"
                    aria-label="Upload ZIP file"
                  />
                  <div className="flex flex-col items-center gap-4">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                      <Upload className="w-7 h-7 text-primary" />
                    </div>
                    <div>
                      <p className="text-lg font-semibold mb-1">
                        {dragOver ? 'Drop your ZIP here' : 'Drag & drop your ZIP file'}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        or click to browse — expects a <code className="text-xs px-1.5 py-0.5 rounded bg-muted">data/</code> folder with{' '}
                        <code className="text-xs px-1.5 py-0.5 rounded bg-muted">R*.json</code> files
                      </p>
                    </div>
                  </div>
                </div>

                {error && (
                  <Alert variant="destructive" className="mt-4">
                    <XCircle className="h-4 w-4" />
                    <AlertTitle>Upload Error</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                  <Feature icon={<ShieldCheck className="w-4 h-4" />} text="Auto-repairs broken JSON" />
                  <Feature icon={<FileJson className="w-4 h-4" />} text="~2,560 MCQ questions" />
                  <Feature icon={<Sparkles className="w-4 h-4" />} text="KaTeX math rendering" />
                </div>
              </>
            ) : (
              <div className="py-6">
                <div className="flex items-center gap-3 mb-6">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                  <div>
                    <p className="font-semibold">{stageLabel}</p>
                    <p className="text-xs text-muted-foreground">
                      {stage === 'repairing' && 'Fixing invalid escape sequences, extracting partial objects...'}
                      {stage === 'indexing' && 'Normalizing bloom levels, deduplicating IDs...'}
                    </p>
                  </div>
                </div>
                <Progress value={progress} className="h-2 mb-3" />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{stage}</span>
                  <span>{progress}%</span>
                </div>
                {stage === 'repairing' && (
                  <div className="mt-4 text-xs text-muted-foreground space-y-1 font-mono bg-muted/50 p-3 rounded-md">
                    <div>Stage 1: ZIP extraction ✓</div>
                    <div>Stage 2: File scanning ✓</div>
                    <div className="text-primary">→ Stage 3: JSON repair (strict → escape-fix → tolerant → partial)</div>
                    <div className="text-muted-foreground/50">Stage 4: Math normalization (pending)</div>
                    <div className="text-muted-foreground/50">Stage 5: Field normalization (pending)</div>
                    <div className="text-muted-foreground/50">Stage 6: Quality report (pending)</div>
                  </div>
                )}
              </div>
            )}
          </Card>

          <p className="text-center text-xs text-muted-foreground mt-6">
            All processing happens locally in your browser. Your data never leaves your device.
          </p>
        </div>
      </main>
      <footer className="border-t bg-card/50 py-4 px-6 text-center text-xs text-muted-foreground safe-bottom">
        ExamPrep Studio · Built for university entrance exam preparation
      </footer>
    </div>
  )
}

function Feature({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
      <span className="text-primary">{icon}</span>
      <span className="text-muted-foreground">{text}</span>
    </div>
  )
}

// ===== Data Quality Dashboard =====

function QualityDashboard({
  report,
  onContinue,
  onReupload,
}: {
  report: RepairReport
  onContinue: () => void
  onReupload: () => void
}) {
  const recoveryRate =
    report.totalFiles > 0
      ? ((report.cleanFiles + report.repairedFiles) / report.totalFiles) * 100
      : 0
  const healthColor =
    recoveryRate >= 90 ? 'text-success' : recoveryRate >= 70 ? 'text-warning' : 'text-destructive'
  const healthLabel =
    recoveryRate >= 90 ? 'Excellent' : recoveryRate >= 70 ? 'Good' : 'Needs Attention'
  const healthBg =
    recoveryRate >= 90 ? 'bg-success' : recoveryRate >= 70 ? 'bg-warning' : 'bg-destructive'

  return (
    <div className="min-h-screen flex flex-col bg-grid">
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <div className="max-w-5xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8 animate-fade-in">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-success/10 mb-4">
              <CheckCircle2 className="w-8 h-8 text-success" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight mb-1">Dataset Ready</h1>
            <p className="text-muted-foreground">
              Your dataset has been processed and is ready to use.
            </p>
          </div>

          {/* Health indicator */}
          <Card className="p-6 mb-6">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Overall Health</p>
                <p className={`text-3xl font-bold ${healthColor}`}>{healthLabel}</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground mb-1">Recovery Rate</p>
                <p className="text-3xl font-bold">{recoveryRate.toFixed(1)}%</p>
              </div>
            </div>
            <div className="mt-4 h-2 rounded-full bg-muted overflow-hidden">
              <div className={`h-full ${healthBg} transition-all duration-1000`} style={{ width: `${recoveryRate}%` }} />
            </div>
          </Card>

          {/* Stats grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <StatCard label="Total Questions" value={report.totalQuestions} icon={<FileJson className="w-5 h-5" />} color="text-primary" />
            <StatCard label="Clean Files" value={report.cleanFiles} icon={<CheckCircle2 className="w-5 h-5" />} color="text-success" />
            <StatCard label="Repaired Files" value={report.repairedFiles} icon={<AlertTriangle className="w-5 h-5" />} color="text-warning" />
            <StatCard label="Unrecoverable" value={report.unrecoverableFiles} icon={<XCircle className="w-5 h-5" />} color="text-destructive" />
          </div>

          {/* Per-subject breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <Card className="p-5">
              <h3 className="font-semibold mb-3 text-sm">Questions by Subject</h3>
              <div className="space-y-2">
                {Object.entries(report.perSubject)
                  .sort((a, b) => b[1].questions - a[1].questions)
                  .map(([subject, data]) => {
                    const max = Math.max(...Object.values(report.perSubject).map((s) => s.questions))
                    return (
                      <div key={subject}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="font-medium">{subject}</span>
                          <span className="text-muted-foreground">{data.questions}</span>
                        </div>
                        <div className="h-2 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full bg-primary transition-all duration-700"
                            style={{ width: `${(data.questions / max) * 100}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="font-semibold mb-3 text-sm">Questions by Grade</h3>
              <div className="space-y-2">
                {Object.entries(report.perGrade)
                  .sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))
                  .map(([grade, data]) => {
                    const max = Math.max(...Object.values(report.perGrade).map((s) => s.questions))
                    return (
                      <div key={grade}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="font-medium">{grade}</span>
                          <span className="text-muted-foreground">{data.questions}</span>
                        </div>
                        <div className="h-2 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full bg-secondary transition-all duration-700"
                            style={{ width: `${(data.questions / max) * 100}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
              </div>
            </Card>
          </div>

          {/* Anomalies */}
          {report.anomalies.length > 0 && (
            <Card className="p-5 mb-6 border-warning/30">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h3 className="font-semibold mb-2">Anomalies Detected</h3>
                  <ul className="space-y-1 text-sm text-muted-foreground">
                    {report.anomalies.map((a, i) => (
                      <li key={i}>• {a}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </Card>
          )}

          {/* Repair log (collapsible) */}
          <Card className="p-5 mb-6">
            <details>
              <summary className="cursor-pointer font-semibold text-sm flex items-center gap-2">
                <FileArchive className="w-4 h-4" />
                Repair Log ({report.files.length} files)
              </summary>
              <div className="mt-3 max-h-96 overflow-y-auto scrollbar-thin text-xs space-y-1">
                {report.files
                  .filter((f) => f.status !== 'clean')
                  .map((f, i) => (
                    <div
                      key={i}
                      className={`flex items-center gap-2 p-2 rounded ${
                        f.status === 'unrecoverable'
                          ? 'bg-destructive/5'
                          : f.status === 'repaired'
                            ? 'bg-warning/5'
                            : 'bg-muted/50'
                      }`}
                    >
                      <span className="font-mono flex-1 truncate">{f.path}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                          f.status === 'unrecoverable'
                            ? 'bg-destructive/10 text-destructive'
                            : f.status === 'repaired'
                              ? 'bg-warning/10 text-warning'
                              : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {f.status} · {f.repairMethod}
                      </span>
                      <span className="text-muted-foreground">{f.questionsCount}Q</span>
                    </div>
                  ))}
                {report.files.filter((f) => f.status === 'clean').length > 0 && (
                  <p className="text-muted-foreground text-center pt-2">
                    + {report.files.filter((f) => f.status === 'clean').length} clean files
                  </p>
                )}
              </div>
            </details>
          </Card>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button onClick={onContinue} size="lg" className="gap-2">
              Continue to Dashboard
              <CheckCircle2 className="w-4 h-4" />
            </Button>
            <Button onClick={onReupload} size="lg" variant="outline" className="gap-2">
              <Upload className="w-4 h-4" />
              Upload Different File
            </Button>
          </div>
        </div>
      </main>
      <footer className="border-t bg-card/50 py-4 px-6 text-center text-xs text-muted-foreground safe-bottom">
        ExamPrep Studio · All data stored locally in your browser
      </footer>
    </div>
  )
}

function StatCard({
  label,
  value,
  icon,
  color,
}: {
  label: string
  value: number
  icon: React.ReactNode
  color: string
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className={color}>{icon}</span>
      </div>
      <p className="text-2xl font-bold tabular-nums">{value.toLocaleString()}</p>
    </Card>
  )
}
