# ExamPrep Studio

A premium, fully client-side exam-prep web app built with Next.js 16, TypeScript, and Tailwind CSS. Upload a ZIP of MCQ data and get a complete study platform — practice, timed exams, flashcards, analytics, and more. All processing happens in the browser; no backend required.

![ExamPrep Studio](https://img.shields.io/badge/Next.js-16-black) ![TypeScript](https://img.shields.io/badge/TypeScript-5-blue) ![License](https://img.shields.io/badge/license-MIT-green)

## ✨ Features

- **Drag-and-drop ZIP upload** with a multi-stage JSON repair pipeline (handles broken escape sequences, recovers ~98% of malformed files)
- **KaTeX math rendering** — correctly displays inline `\( ... \)` and block `\[ ... \]` LaTeX, including double-escaped and bare commands
- **Tiered explanations** — Beginner / Intermediate / Advanced tabs for every question
- **Timed exam mode** with countdown timer, question navigator, and performance breakdown
- **Flashcards** with flip animation, built from the dataset's `explanations_tiered.flashcard` field
- **Glossary browser** with alphabetical navigation and related-term linking
- **Revision hub** — wrong-answer journal, misconception review, spaced repetition (SRS)
- **Analytics dashboard** — accuracy trend, subject radar, difficulty donut, GitHub-style activity heat map, Bloom-level performance
- **Full-text search** with faceted filters (subject, grade, difficulty, Bloom level, MCQ type, unit)
- **Offline-first** — all data persists in IndexedDB after first upload; works without internet
- **Dark mode**, mobile-first responsive, keyboard shortcuts, export/import progress

## 🚀 Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) 18+ 
- [Bun](https://bun.sh/) (recommended) or npm

### Install & Run

```bash
# Install dependencies
bun install

# Start the dev server
bun run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Upload Your Data

1. Prepare a ZIP file containing a `data/` folder structured as:
   ```
   data/
   ├── Biology/
   │   ├── Grade_9/  → Unit_1 ... Unit_6/
   │   ├── Grade_10/ → Unit_1 ... Unit_6/
   │   └── ...
   ├── Chemistry/
   ├── Mathematics/
   └── Physics/
   ```
2. Each `Unit_X/` folder contains `R1.json`, `R2.json`, ... files with up to 10 MCQs each
3. Drag-and-drop the ZIP onto the upload screen — the app repairs, normalizes, and indexes everything automatically

## 📦 Deploy

### Vercel (recommended, free)

1. Push this repo to GitHub
2. Go to [vercel.com](https://vercel.com) → "Add New Project" → select your repo → Deploy
3. You get a free `your-app.vercel.app` URL

### Static export (GitHub Pages, Netlify, Cloudflare Pages)

Edit `next.config.ts`:
```ts
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  // ...
};
```

Then:
```bash
bun run build    # creates out/ folder
```

Upload the `out/` folder to your static host.

## 🏗️ Tech Stack

- **Framework**: Next.js 16 (App Router) + TypeScript 5
- **Styling**: Tailwind CSS 4 + shadcn/ui (New York)
- **Math**: KaTeX
- **State**: Zustand + TanStack Query
- **Persistence**: IndexedDB (via `idb`)
- **Charts**: Recharts
- **ZIP handling**: fflate
- **Animations**: Framer Motion

## 📁 Project Structure

```
src/
├── app/
│   ├── globals.css        # Design tokens + KaTeX CSS
│   ├── layout.tsx         # Root layout with ThemeProvider
│   └── page.tsx           # View router (upload ↔ app shell)
├── components/
│   ├── exam-prep/         # All app views + shared components
│   │   ├── upload-flow.tsx
│   │   ├── app-shell.tsx
│   │   ├── dashboard-view.tsx
│   │   ├── browse-view.tsx
│   │   ├── practice-view.tsx
│   │   ├── exam-view.tsx
│   │   ├── search-view.tsx
│   │   ├── flashcards-view.tsx
│   │   ├── glossary-view.tsx
│   │   ├── revision-view.tsx
│   │   ├── analytics-view.tsx
│   │   ├── session-builder-view.tsx
│   │   ├── settings-view.tsx
│   │   └── math.tsx       # KaTeX wrapper
│   └── ui/                # shadcn/ui primitives
└── lib/
    ├── types.ts           # All TypeScript types
    ├── json-repair.ts     # 4-stage repair pipeline
    ├── math-normalize.ts  # LaTeX normalization
    ├── idb-store.ts       # IndexedDB schema + queries
    └── store.ts           # Zustand global store
```

## 🔧 The JSON Repair Pipeline

The dataset contains ~33% malformed JSON files (invalid escape sequences from LaTeX like `\(`, `\[`). The repair pipeline runs each file through 4 stages:

1. **Strict parse** — `JSON.parse` directly
2. **Escape-fix** — char-by-char walk that doubles any backslash before a non-standard escape character
3. **Tolerant parse** — removes trailing commas and JS-style comments
4. **Partial extraction** — regex-finds individual `{...}` question objects in unrecoverable files

After parsing, each question is normalized: Bloom levels (Analyse → Analyse, Interpret → Understand), difficulty, MCQ type, subject name casing, and question ID deduplication.

## 📝 License

MIT — free to use, modify, and distribute.

## 🙏 Acknowledgements

Built for students preparing for national university entrance exams. Made with care for focused learning.
