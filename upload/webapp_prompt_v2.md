# Grand Prompt: Build a Professional Exam-Prep Web App from a ZIP Dataset

## Role & Context

You are a senior full-stack engineer, product designer, and performance-focused architect. Build a professional, polished, production-ready web application that helps students prepare for national university entrance exams using a ZIP file containing a structured `data` folder.

The user will upload one ZIP file. Inside that ZIP is the full dataset folder, organized like this:

```
data/
├── Biology/
│   ├── Grade_9/  → Unit_1 through Unit_6
│   ├── Grade_10/ → Unit_1 through Unit_6
│   ├── Grade_11/ → Unit_1 through Unit_6
│   └── Grade_12/ → Unit_1 through Unit_6
├── Chemistry/
│   ├── Grade_9/  → Unit_1 through Unit_5
│   ├── Grade_10/ → Unit_1 through Unit_6
│   ├── Grade_11/ → Unit_1 through Unit_6
│   └── Grade_12/ → Unit_1 through Unit_5   ← NOTE: only 5 units
├── Mathematics/
│   ├── Grade_9/  → Unit_1' and  Unit_1 through Unit_8   ← NOTE: Unit_1' is real. it is not an error.
│   ├── Grade_10/ → Unit_1 through Unit_7
│   ├── Grade_11/ → Unit_1 through Unit_8
│   └── Grade_12/ → Unit_1 through Unit_5
└── Physics/
    ├── Grade_9/  → Unit_1 through Unit_7
    ├── Grade_10/ → Unit_1 through Unit_6
    ├── Grade_11/ → Unit_1 through Unit_7
    └── Grade_12/ → Unit_1 through Unit_5
```

- **479 JSON files** total across all subject/grade/unit combinations
- Each JSON file is named like `R1.json`, `R2.json`, `R3.json`, etc.
- Each JSON file contains a batch of **up to 10 MCQ questions** (some have fewer; some have zero when exhausted)
- The unit structure is fixed, but the number of JSON files inside each unit is dynamic
- The dataset contains approximately **2,560 questions** total across all files
- The dataset contains approximately **159 broken JSON files** (~33% of all files) that need repair

The `R*.json` files are AI-generated educational records. Your app must automatically detect all folders and files after upload without hardcoding subject names, grades, units, or file counts.

---

## Primary Goal

Create a beautiful, fast, modern, fully responsive, single-page web app that turns the uploaded ZIP dataset into a complete study platform for university entrance exam preparation.

The app must feel premium, polished, and highly usable on both desktop and mobile phones.

---

## Core Product Vision

This is not just a JSON viewer. It is a full student study system built on top of the dataset. The app should help students:

- practice MCQs with instant feedback
- review tiered explanations at multiple difficulty levels
- study by topic, section, or concept
- track weak areas with analytics
- revise efficiently with spaced repetition
- simulate real timed exams
- search all content instantly
- learn from flashcards, glossary entries, and misconception warnings
- build custom practice sessions
- export and share questions
- study offline after first load

---

## Math and Symbol Rendering Requirements

The app must display mathematical formulas and symbols perfectly, with no exceptions.

**Requirements:**

- Detect and render LaTeX-style math found in JSON content using **KaTeX** (preferred for speed)
- Correctly display both inline math (`\( ... \)`) and block math (`\[ ... \]`)
- Correctly display unescaped LaTeX like `\tau = mgd`, `\frac{1}{2}`, `\sum_{i=1}^{n}`
- Render Greek letters, superscripts, subscripts, fractions, roots, integrals, sums, and special symbols
- Handle **double-escaped backslashes** (`\\tau`, `\\frac`) — normalize to single backslash before rendering
- Render escaped math strings safely and consistently
- Never show raw LaTeX markup to the student when rendering is possible
- Keep math readable on both desktop and mobile (minimum font size for formulas)
- Preload KaTeX CSS and fonts eagerly to avoid flash of unstyled math

---

## Data Schema — What Each JSON File Contains

Each `R*.json` file has this top-level structure:

```jsonc
{
  // --- Engine Metadata (not student-relevant, store but don't display) ---
  "engine_version": "mcq_engine_spec_v9",
  "engine_timestamp": "...",
  "round_id": "R01",
  "batch_sequence": 1,
  "__STATE__": { /* complex generation state — ignore for student UI */ },

  // --- Batch Metadata ---
  "grade": "Grade 12",
  "subject": "Physics",
  "unit": "Unit 1: Application of physics in other fields",
  "pdf_filename": "P12U1.pdf",
  "generation_parameters": { ... },
  "exhaustion_reached": false,
  "user_stopped": false,
  "safety_limit_triggered": false,

  // --- Validation Report (optional display: show batch health) ---
  "validation_report": {
    "batch_validation": {
      "questions_validated": "10/10",
      "batch_status": "PASSED" // or "FAILED"
    },
    "coverage_metrics": { ... },
    "cheating_detection": { ... }
  },

  // --- The Questions Array ---
  "questions": [
    {
      // === Identity & Classification ===
      "question_id": "G12_Phys_U1_Q001",
      "generation_timestamp": "...",
      "grade": "Grade 12",
      "subject": "Physics",
      "unit": "Unit 1: Application of physics in other fields",
      "section": "1.1 Physics and other sciences",
      "subsection": "Physics and chemistry",
      "sub_subsection": null,              // sometimes null
      "structural_anchor": "Physics and chemistry",
      "mcq_type": "F",                     // SEE MCQ TYPE REFERENCE BELOW
      "difficulty_level": "medium",       // "easy" | "medium" | "hard"
      "quality_metrics": {
        "stem_complexity_score": 75,
        "distractor_quality_score": 88,
        "cognitive_level": "analyze",
        "exam_alignment_score": 92
      },

      // === Question Content ===
      "question": "Atomic physics explains how individual atoms join through covalent bonds...",
      "options": {
        "A": "Heisenberg uncertainty principle",
        "B": "Pauli exclusion principle",
        "C": "Wave-particle duality",
        "D": "Planck's quantization rule"
      },
      "correct_answer": "B",
      "hint": "Consider which principle restricts electron arrangement in orbitals.",
      "explanation": "The Pauli exclusion principle limits electron occupancy...",

      // === Formula & Numeric Data ===
      "formula_used": ["\\tau = mgd"],    // list of LaTeX formulas
      "numeric": {
        "is_numeric": false,               // true for calculation questions
        "given_values": null,              // { "m": "5 kg", "g": "9.8 m/s²" }
        "answer_value": null,              // "49 N"
        "answer_unit": null,               // "N"
        "calculation_steps": null,         // step-by-step solution
        "significant_figures": null
      },

      // === Tiered Explanations (RICH CONTENT) ===
      "explanations_tiered": {
        "definition": "The Pauli exclusion principle states that...",
        "concept_summary": "Electron configuration in orbitals...",
        "beginner": "Think of parking spots...",
        "intermediate": "The Pauli exclusion principle restricts...",
        "advanced": "Pauli exclusion arises from antisymmetry...",
        "worked_solution": [],
        "reasoning_steps": ["Step 1...", "Step 2...", "Step 3..."],
        "formula_analysis": [{
          "formula": "\\(\\tau = mgd\\)",
          "name": "Torque due to weight",
          "variables": [
            { "symbol": "\\(\\tau\\)", "meaning": "torque", "unit": "N·m" },
            { "symbol": "\\(m\\)", "meaning": "mass", "unit": "kg" },
            { "symbol": "\\(g\\)", "meaning": "gravitational acceleration", "unit": "m/s²" },
            { "symbol": "\\(d\\)", "meaning": "horizontal offset of center of mass", "unit": "m" }
          ]
        }],
        "misconceptions": [
          "Heisenberg uncertainty only limits simultaneous knowledge...",
          "Wave-particle duality describes electron behaviour but..."
        ],
        "related_concepts": ["Valence electrons", "Covalent bonding", "Electron configuration", "Hund's rule"],
        "revision_note": "Pauli exclusion: max 2 e⁻ per orbital...",
        "glossary_entry": {
          "term": "Pauli exclusion principle",
          "definition": "No two fermions can occupy the same quantum state...",
          "example_equation": null,
          "related_terms": ["Fermion", "Electron configuration"]
        },
        "flashcard": {
          "front": "Which quantum principle limits the number of electrons per orbital?",
          "back": "Pauli exclusion principle — each orbital holds max 2 e⁻..."
        },
        "concept_map_nodes": [
          { "source": "Pauli exclusion principle", "relation": "determines", "target": "Valence electron count" },
          { "source": "Valence electron count", "relation": "enables", "target": "Covalent bonding" }
        ]
      },

      // === Visual System (44 questions have visuals) ===
      "visual_system": {
        "requires_visual": false,          // true for 44 questions
        "visual_type": null,               // "geometry" | "graph" | "circuit" | "chemistry" | "biology" | "flowchart" | "number_line"
        "visual_title": null,
        "visual_description": null,        // text description of what to render
        "rendering_engine": null,
        "geometry_spec": null,              // for geometry visuals
        "graph_spec": null,                 // for graph visuals
        "table_spec": null,                 // for table visuals
        "circuit_spec": null,               // for circuit diagrams
        "chemistry_spec": null,             // for chemistry diagrams
        "biology_spec": null,               // for biology diagrams
        "flowchart_spec": null,             // for flowcharts
        "number_line_spec": null           // for number line visuals
      },

      // === Layout Metadata (internal — use for rendering hints) ===
      "layout_metadata": { ... },

      // === Publishing Metadata (EXTRA CONTENT) ===
      "publishing_metadata": {
        "target_documents": ["question_bank", "exam_paper"],
        "flashcard_deck": "Physics Unit 1 — Physics and Chemistry",
        "flashcard_front": "...",
        "flashcard_back": "...",
        "glossary_term": "Pauli exclusion principle",
        "glossary_definition": "...",
        "revision_note": "...",
        "teacher_note": "Common error: students confuse Pauli with Hund's rule...",
        "bloom_level": "Analyse",           // SEE BLOOM LEVEL REFERENCE BELOW
        "learning_objective_tag": "Explain how quantum principles determine chemical bonding",
        "concept_map_nodes": [...],
        "workbook_section": "1.1 Physics and chemistry",
        "solution_manual_note": "Answer B. Pauli exclusion dictates..."
      },

      // === Coverage & Validation (internal) ===
      "coverage": { ... },
      "validation": {
        "no_repetition_confirmed": true,
        "length_constraints_passed": true,
        "option_parallelism_score": 95,
        "explanation_validation": {
          "word_overlap_percentage": 12,
          "educational_value_score": 90
        }
      },
      "source_trace": { ... }
    }
  ]
}
```

### MCQ Type Reference

The dataset uses **14 MCQ type codes** (A through N). Each type represents a different question format:

| Code | Question Format | Description |
|---|---|---|
| A | Factual Recall | Direct recall of a fact or definition |
| B | Conceptual Understanding | Test understanding of concepts |
| C | Application | Apply knowledge to a new scenario |
| D | Analysis | Break down and analyze relationships |
| E | Numerical Calculation | Calculate a numerical answer |
| F | Formula-Based | Identify the correct formula or principle |
| G | Scenario-Based | Apply physics/math to real-world scenario |
| H | Comparison | Compare two or more concepts |
| I | Classification | Classify items into categories |
| J | Cause & Effect | Identify causal relationships |
| K | Multi-Concept | Requires combining multiple concepts |
| L | Exception/Not | "Which of the following is NOT..." |
| M | Matching/Mapping | Match items between two sets |
| N | Sequence/Order | Arrange in correct order |

**Implementation note:** The AI generator may not have followed these mappings perfectly. Treat the `mcq_type` as a hint for display/styling but do not assume strict adherence. All types are 4-option MCQs (A/B/C/D) in practice.

### Bloom's Taxonomy Levels Found

| Standard Level | Count | Notes |
|---|---|---|
| Remember | 758 | Base level |
| Understand | 504 | Comprehension |
| Apply | 640 | Practical use |
| Analyse | 375 | British spelling |
| Analyze | 51 | American spelling (normalize to Analyse) |
| Evaluate | 44 | Judgment level |
| Interpret | 5 | Non-standard — map to Understand |
| Interpretation | 10 | Non-standard — map to Understand |
| Classify | 1 | Non-standard — map to Analyse |
| Classification | 1 | Non-standard — map to Analyse |
| Missing/null | 171 | No bloom level assigned |

**Implementation note:** Normalize all bloom levels to standard taxonomy: Remember → Understand → Apply → Analyse → Evaluate → Create. Non-standard variants should be mapped appropriately.

### Data Statistics Summary

| Metric | Value |
|---|---|
| Total JSON files | 479 |
| Files that parse cleanly | ~320 |
| Files needing repair | ~159 (33%) |
| Files with zero questions | 1 (exhaustion-reached) |
| Total valid questions | ~2,560 |
| Easy questions | ~1,362 |
| Medium questions | ~1,014 |
| Hard questions | ~183 |
| Questions with formulas | ~980 |
| Numeric/calculation questions | ~539 |
| Visual questions (with specs) | ~44 |
| MCQ type codes | 14 (A through N) |
| Subjects | 4 (Biology, Chemistry, Mathematics, Physics) |
| Grades | 4 each (Grade 9, 10, 11, 12) |
| Units per subject/grade | 5–8 (varies) |

---

## Mandatory First Step: Fix and Normalize the Dataset

Before building any browsing, search, or study UI, the application must first repair and normalize the uploaded ZIP data.

**This step is non-negotiable.** 33% of files are broken. Without a robust repair pipeline, one-third of the content will be lost.

### Repair Pipeline Architecture

The system must process files through a multi-stage repair pipeline:

```
Stage 1: ZIP Extraction
  ├── Extract ZIP safely (handle nested zips, path traversal attacks)
  ├── Detect folder hierarchy automatically
  └── Handle edge cases: missing data/ wrapper

Stage 2: File Scanning & Categorization
  ├── Scan all files recursively
  ├── Categorize: JSON | Empty | Non-JSON
  └── Build file manifest

Stage 3: JSON Repair (per file, in order)
  ├── Attempt 1: Strict JSON.parse
  │   └── If success → proceed to validation
  ├── Attempt 2: Regex escape fixing
  │   ├── Fix invalid \escape sequences (e.g., \t not inside quotes)
  │   ├── Convert raw backslash-LaTeX to valid JSON strings
  │   ├── Common patterns: \tau → \\tau, \frac → \\frac, \sum → \\sum
  │   └── Re-attempt JSON.parse
  ├── Attempt 3: JSON5 tolerant parse
  │   ├── Allow trailing commas
  │   ├── Allow unquoted keys
  │   └── Re-attempt parse
  ├── Attempt 4: Partial array extraction
  │   ├── Use regex to find individual { } question objects within broken file
  │   ├── Extract as many complete question objects as possible
  │   └── Reconstruct a valid questions array
  └── Attempt 5: Mark as unrecoverable
      └── Log the failure, skip gracefully

Stage 4: Math Normalization
  ├── Detect all LaTeX in question text, options, hints, explanations
  ├── Normalize double-escaped: \\( → \(, \\) → \), \\tau → \tau
  ├── Normalize bare backslash patterns: \frac{a}{b} (not in \( \))
  ├── Wrap unescaped inline LaTeX in \( \) delimiters
  ├── Wrap unescaped block LaTeX in \[ \] delimiters
  └── Validate against KaTeX parse (catch remaining issues)

Stage 5: Field Normalization
  ├── Normalize bloom levels (Analyze → Analyse, Interpret → Understand, etc.)
  ├── Fill missing bloom levels from cognitive_level or quality_metrics
  ├── Normalize grade names: "Grade 12" → "Grade_12" for consistency
  ├── Normalize difficulty: lowercase, handle nulls → default to "medium"
  ├── Deduplicate question IDs across the entire dataset
  └── Index by: subject, grade, unit, section, subsection, difficulty, bloom, mcq_type

Stage 6: Quality Report Generation
  ├── Files parsed: X clean, Y repaired, Z unrecoverable
  ├── Questions recovered: total, per subject, per grade
  ├── Math expressions normalized: count
  ├── Bloom levels normalized: count
  ├── Anomalies detected: list (missing units, empty files, etc.)
  └── Store report for display in Data Quality Dashboard
```

### Data Quality Dashboard

After upload and repair, show a dedicated dashboard screen with:

- **Overall health**: Green/Yellow/Red indicator based on recovery rate
- **File statistics**: Pie chart of clean vs repaired vs unrecoverable
- **Question count**: Total, per subject (bar chart), per grade
- **Repair log**: Expandable list of files that were repaired and how
- **Anomaly warnings**: "Chemistry Grade 12 has only 5 units (expected 6)"
- **Continue button**: Proceed to the main app once student confirms

---

## Data Persistence & Offline Strategy

Since there is no user authentication:

- **Primary storage**: Browser localStorage / IndexedDB for all parsed question data and student progress
- **Export/Import**: Allow students to export their progress (questions attempted, bookmarks, notes) as a JSON file, and re-import on another device
- **Offline support**: After initial ZIP upload and parsing, the entire dataset lives in the browser. Implement a service worker so the app works fully offline after first load.
- **Session resilience**: If the student closes the browser, all progress must persist. Show "Continue where you left off" on return.
- **Data size estimate**: ~2,560 questions × ~2KB each ≈ 5MB of parsed data. This fits comfortably in IndexedDB.

---

## Required Features (Ordered by Priority)

### P0 — Core Features (Must Have)

#### 1. ZIP Upload & Data Ingestion

- Drag-and-drop or click-to-upload ZIP file
- Upload progress bar with stage indicators (Extracting → Repairing → Indexing → Ready)
- Animated background processing indicator
- Automatic detection of folder structure
- Run the full repair pipeline (see above)
- Store all parsed data in IndexedDB
- Show Data Quality Dashboard after completion
- Allow re-upload (replace entire dataset)

#### 2. Question Practice Mode

Students must be able to:

- Answer MCQs one by one in a clean, focused card layout
- See the correct answer immediately after submission (with green/red highlighting)
- View the explanation after answering
- Reveal the hint before answering (collapsible, one click)
- Choose explanation depth: Beginner / Intermediate / Advanced tabs
- Move to next or previous question
- Filter by subject, grade, unit, section, difficulty, bloom level, or mcq_type
- See question metadata: ID, difficulty badge, bloom level tag, mcq type tag, section path
- See formula analysis if the question has formulas (with variable breakdown table)
- See misconception warnings (expandable, styled as warning callouts)
- See related concepts as clickable tags
- Copy the question, options, and correct answer all at once in a clean formatted block
- Copy the full explanation (at current tier level)
- Open Google search for the current question or concept with one click
- Bookmark/save the question
- Answer with keyboard shortcuts: 1/2/3/4 for A/B/C/D, Enter to submit, H for hint, → for next

#### 3. Dataset Explorer

Create a hierarchical explorer:

- **Level 1**: Subject cards (Biology, Chemistry, Mathematics, Physics) — with question counts and progress indicators
- **Level 2**: Grade list within subject (Grade 9, 10, 11, 12) — with question counts
- **Level 3**: Unit list within grade — with question counts and completion percentage
- **Level 4**: Question list within unit — paginated, showing question ID, difficulty, and status (new / correct / incorrect / bookmarked)
- **Breadcrumb navigation**: Subject > Grade > Unit always visible and clickable
- Fast and easy to navigate, with expand/collapse animation

#### 4. Search & Filter

Provide powerful search:

- Full-text search across question text, explanations, hints, glossary terms
- Filter by: keyword, question ID, subject, grade, unit, section, subsection, difficulty, bloom level, mcq type, learning objective
- Search results displayed as a scannable list with highlighted matches
- Faceted sidebar with active filter chips
- Clear all filters button
- Quick action: "Search this on Google" from any search result

#### 5. Math Rendering

- KaTeX for all mathematical expressions (inline and block)
- Normalize LaTeX before rendering (double-escape handling)
- Ensure formulas are readable on mobile (minimum touch-friendly sizing)
- No flash of raw LaTeX — render or show placeholder, never raw markup

---

### P1 — Important Features

#### 6. Exam Mode

Create a timed mock exam mode:

- **Session Builder**: Select subjects, grades, units to include
- **Question count**: Choose number of questions (10, 20, 30, 50, all)
- **Timer**: Configurable time limit (15min, 30min, 45min, 60min, 90min, unlimited)
- **Randomization**: Shuffle question order
- **During exam**: Full-screen focused mode, countdown timer, question navigator sidebar, no explanations shown
- **After exam**: Score summary, time taken, correctness percentage, per-subject breakdown
- **Review**: List of all incorrect answers with full explanations
- **Performance breakdown**: Accuracy by difficulty, accuracy by bloom level, time per question

#### 7. Progress Tracking

Track and persist:

- Questions attempted (total count, per subject, per unit)
- Correct vs incorrect ratio
- Accuracy by subject (horizontal bar chart)
- Accuracy by unit within subject
- Accuracy by difficulty level
- Recently missed questions (last 20, with timestamps)
- Revision history (sessions completed, dates)
- Total study time (if tracked per session)
- Questions remaining (total - attempted)
- Completion percentage per unit

#### 8. Favorites and Bookmarks

Allow students to save:

- Individual questions (star/bookmark icon on each question card)
- Quick access to bookmarked questions from the dashboard
- Filter bookmarks by subject
- Remove from bookmarks
- All bookmarks persisted in localStorage

#### 9. Flashcard Mode

Use the built-in flashcard data from `explanations_tiered.flashcard` and `publishing_metadata.flashcard_front/back`:

- Browse flashcards by subject, grade, unit
- Flip animation to reveal answer
- Mark as "Know it" / "Still learning"
- Swipe or click to go next/previous
- Show progress: X of Y cards reviewed
- Group by flashcard_deck from publishing_metadata
- Filter: "Only cards I'm still learning"

#### 10. Glossary Mode

Use the built-in glossary data from `explanations_tiered.glossary_entry` and `publishing_metadata.glossary_term/definition`:

- Alphabetical glossary browser
- Per-subject glossary views
- Search within glossary
- Each entry shows: term, definition, example equation (if any), related terms as links
- Click a related term to jump to its entry

#### 11. Revision Mode

Create a revision experience:

- **Wrong Answer Journal**: Auto-collected list of every question the student answered incorrectly, grouped by subject > unit > section
- **Re-attempt mode**: Go through all wrong answers again; if answered correctly 3 times, remove from journal
- **Misconception Review**: Show misconception warnings from previously missed questions
- **Revision Notes**: Show all revision_note fields from questions the student has attempted
- **Quick Review**: "Show me 10 questions I got wrong last week"

---

### P2 — Enhanced Features

#### 12. Custom Practice Session Builder

Let students build custom practice sessions:

- Select subjects (multi-select)
- Select grades (multi-select)
- Select units (multi-select)
- Select difficulty levels (easy, medium, hard, mixed)
- Select question count (5, 10, 15, 20, 30, 50, all matching)
- Timer option: timed or untimed
- "Questions I got wrong before" toggle
- "Random order" toggle
- Save session presets (store in localStorage)
- Start session → enters full practice mode

#### 13. Analytics Dashboard

- **Accuracy trend over time**: Line chart showing daily/weekly accuracy percentage
- **Subject radar chart**: 4-axis radar showing accuracy per subject
- **Difficulty distribution of wrong answers**: Donut chart showing easy/medium/hard breakdown of mistakes
- **Strengths & weaknesses**: Auto-calculated "Weakest units" list based on accuracy
- **Study activity**: Calendar heat map showing days studied (like GitHub contributions)
- **Bloom level performance**: Bar chart showing accuracy at each bloom level

#### 14. Concept Map Explorer

Use the `concept_map_nodes` data to build interactive concept relationship views:

- Per-subject concept graph
- Nodes represent concepts, edges represent relationships
- Click a node → see all questions related to that concept
- Color nodes by student accuracy (green = strong, red = weak)
- Collapsible/zoomable graph view

#### 15. Spaced Repetition (SRS)

Implement a simplified Anki-style spaced repetition system:

- Track when each question was last seen and whether it was answered correctly
- Priority queue: questions answered incorrectly come back sooner
- Use difficulty level + bloom level as factors for scheduling
- "Due today" count shown on dashboard
- "Review due" practice mode: only shows questions scheduled for today
- Simple algorithm: wrong → review in 1 day, then 3 days, then 7 days, then 14 days. Correct → push schedule out.

#### 16. Question Notes

- Let students add personal notes to any question (stored in localStorage)
- "I confused this with concept X" style annotations
- Notes icon on question cards that have notes
- Review all notes per subject

---

### P3 — Polish Features

#### 17. Question Card Actions

Every question card should include fast actions:

- **Copy question + options + correct answer**: Full block
- **Copy explanation**: At current tier level
- **Google search**: Opens search with question text
- **Share/Export**: Copy full block to clipboard or share via Web Share API
- **Bookmark**: Save/remove from favorites

All copy actions must produce well-formatted text suitable for pasting into notes, chat, or AI tools:

```
Q: Two stars have the same true brightness...
Options:
  A) 2 times farther
  B) 4 times farther
  C) 8 times farther
  D) 16 times farther
Answer: A (2 times farther)
Topic: Physics > Grade 12 > Unit 1 > 1.1 Physics and astronomy
Difficulty: Medium | Bloom: Analyse
```

#### 18. Keyboard Shortcuts (Practice Mode)

- `1` / `2` / `3` / `4` → Select option A/B/C/D
- `Enter` → Submit answer
- `H` → Toggle hint
- `E` → Toggle explanation
- `Right Arrow` / `Space` → Next question
- `Left Arrow` → Previous question
- `B` → Toggle bookmark
- `Escape` → Back to explorer
- Show a "?" help overlay listing all shortcuts

#### 19. Print / PDF Export

- "Export this unit as printable question paper"
- Clean formatted layout with:
  - Header: Subject, Grade, Unit title
  - Questions numbered sequentially
  - Options labeled A–D
  - Answer key on separate page at the end
  - Include explanations optionally
- Print-optimized CSS (no interactive elements, clean typography)

#### 20. Data Re-Upload

- Allow uploading a new ZIP at any time
- Warning: "This will replace all current data and reset progress"
- Confirm dialog before proceeding
- Re-run full repair pipeline on new data

---

## UI / UX Design Specification

### Design Philosophy: "Academic Premium"

The visual language should feel like **Khan Academy meets Notion** — clean, focused, warm, and approachable. Not a generic admin dashboard. A space designed for focused learning.

### Color System

```
Primary:       Emerald (#059669)              — Growth, learning, correct answers
Primary Hover: Teal (#0D9488)                — Interactive emphasis
Secondary:     Amber (#F59E0B)               — Achievement, highlights, streaks
Accent:        Slate (#475569)                — Structure, body text
Background:    Warm White (#FAFAF9)           — Easy on eyes, not pure white
Surface:       White (#FFFFFF)               — Cards, with warm shadow
Error/Wrong:   Rose (#F43F5E)                — Incorrect answers, errors
Success/OK:    Emerald (#10B981)             — Correct answers, success states
Muted:         Slate-200 (#E2E8F0)           — Borders, dividers, inactive
Muted Text:    Slate-500 (#64748B)            — Secondary text
Dark Surface:  Slate-900 (#0F172A)           — Dark mode surfaces
Dark BG:       Slate-950 (#020617)           — Dark mode background
```

### Typography

```
Font Family:   Inter (Google Fonts) — clean, modern, excellent readability
Headings:     Semi-bold, tracking-tight
Body:         Regular, tracking-normal, leading-relaxed
Monospace:    JetBrains Mono — for question IDs, code-like content
Math:         KaTeX default math font
```

### Spacing System

- Use Tailwind CSS spacing scale consistently
- Cards: `p-4` or `p-6` padding, `gap-4` or `gap-6` between cards
- Sections: `py-8` or `py-12` vertical padding
- Maximum content width: `max-w-5xl` for reading, `max-w-7xl` for dashboards

### Layout Architecture

#### Dashboard (Home Screen)

```
┌──────────────────────────────────────────────────────────────┐
│ [Logo] ExamPrep         [🔍 Search...]         [☀️] [⚙️]    │
├──────────────────────────────────────────────────────────────┤
│                                                                │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐                        │
│  │  📚  │ │  📝  │ │  ⏱️  │ │  🎯  │                        │
│  │  4   │ │2,560 │ │  3h  │ │ 78%  │                        │
│  │Subjs │ │Quests│ │Study │ │Accur │                        │
│  └──────┘ └──────┘ └──────┘ └──────┘                        │
│                                                                │
│  ┌─── Continue Where You Left Off ──────────────────────┐   │
│  │ Physics > Grade 12 > Unit 3 > Q14              [▶]   │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                                │
│  ┌─── Accuracy Trend ──┐  ┌─── Study Activity ──────────┐  │
│  │    [line chart]     │  │  🔥 Streak: 5 days          │  │
│  │                     │  │  📊 127 questions this week  │  │
│  │                     │  │  [Calendar heat map mini]    │  │
│  └─────────────────────┘  └──────────────────────────────┘  │
│                                                                │
│  ┌─── Weakest Areas ──────────┐  ┌─── Quick Practice ────┐  │
│  │ ⚠️ Chemistry Gr12 — 52%     │  │ 🎲 Random 20 Qs     │  │
│  │ ⚠️ Mathematics Gr11 — 61%   │  │ 🧪 Custom Session    │  │
│  │ ⚠️ Biology Gr10 — 68%       │  │ ⏱️ Timed Exam        │  │
│  │        [Review All →]      │  │ 📋 My Bookmarks      │  │
│  └─────────────────────────────┘  └───────────────────────┘  │
│                                                                │
│  ┌─── Subject Overview ───────────────────────────────────┐  │
│  │ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐     │  │
│  │ │Biology  │ │Chemistry│ │Math     │ │Physics  │     │  │
│  │ │620 Qs   │ │590 Qs   │ │780 Qs   │ │570 Qs   │     │  │
│  │ │████░░░░ │ │█████░░░ │ │████░░░░ │ │████░░░░ │     │  │
│  │ │72% done │ │65% done │ │58% done │ │71% done │     │  │
│  │ └─────────┘ └─────────┘ └─────────┘ └─────────┘     │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                                │
├──────────────────────────────────────────────────────────────┤
│  Dashboard  ·  Browse  ·  Practice  ·  Exam  ·  More         │
└──────────────────────────────────────────────────────────────┘
```

#### Question Practice Card

```
┌──────────────────────────────────────────────────────────┐
│ ← Back    Physics · Gr12 · Unit 1 · Q003      ⭐ 🔖      │
│           [Medium ●●○]  [Analyse]  [Type F]             │
├──────────────────────────────────────────────────────────┤
│                                                              │
│  Q3/10                                                       │
│                                                              │
│  Two stars have the same true brightness. Star A appears    │
│  4 times fainter than Star B. How many times farther is    │
│  Star A than Star B?                                        │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  ○  A) 2 times farther                               │   │
│  │  ○  B) 4 times farther                               │   │
│  │  ○  C) 8 times farther                               │   │
│  │  ○  D) 16 times farther                              │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                              │
│  ┌─ 💡 Hint ────────────────────────────────────── [▼] ─┐  │
│  │ Think about the inverse square law for brightness.    │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                              │
│              [ Submit Answer ]                               │
│                                                              │
│  ─ ─ ─ ─ ─ ─ ─ ─ ─ (appears after answering) ─ ─ ─ ─ ─  │
│                                                              │
│  ✅ Correct!  The answer is B.                              │
│                                                              │
│  ┌─ Explanation ─────────────────────────────────────────┐  │
│  │ [Beginner] [Intermediate▼] [Advanced]                │  │
│  │                                                        │  │
│  │ By the inverse square law, brightness ∝ 1/d².        │  │
│  │ If B_A = B_B / 4, then d_A = 2 × d_B.               │  │
│  └────────────────────────────────────────────────────────┘  │
│                                                              │
│  ┌─ Misconception ──────────────────────────────────────┐  │
│  │ ⚠ Many students think 4× fainter means 4× farther,    │  │
│  │ but brightness follows the inverse square law, not     │  │
│  │ a linear relationship.                                  │  │
│  └────────────────────────────────────────────────────────┘  │
│                                                              │
│  Related: Inverse square law · Apparent brightness ·        │
│           Luminosity · Electromagnetic waves                  │
│                                                              │
│  ──────────────────────────────────────────────────────────│
│  📋 Copy  🔍 Google  📤 Share  ⭐ Bookmark  📝 Note         │
│                                                              │
│  ← Previous                              Next →             │
│  (1/2/3/4) (Enter) (H) (E) (←/→/Space)                      │
└──────────────────────────────────────────────────────────┘
```

#### Dataset Explorer (Subject → Grade → Unit → Questions)

```
┌──────────────────────────────────────────────────────────┐
│ ← Dashboard          📂 Browse                            │
├──────────────────────────────────────────────────────────┤
│                                                              │
│  🏠 Biology › Grade 12                                     │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐ │
│  │ Unit 1: Cell Biology              45 Qs   ████░░ 70% │ │
│  │ Unit 2: Genetics                 38 Qs   ███░░░ 55%  │ │
│  │ Unit 3: Evolution                42 Qs   ██░░░░ 30%  │ │
│  │ Unit 4: Ecology                  40 Qs   ░░░░░░  0%  │ │
│  │ Unit 5: Human Physiology         35 Qs   ░░░░░░  0%  │ │
│  │ Unit 6: Plant Biology            30 Qs   ░░░░░░  0%  │ │
│  └──────────────────────────────────────────────────────┘ │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐ │
│  │ Unit 1 Questions                    Filter: All ▾     │ │
│  │ ─────────────────────────────────────────────────────│ │
│  │ G12_Bio_U1_Q001   │ Medium │ 🟢 ✓  │ ⭐           │ │
│  │ G12_Bio_U1_Q002   │ Easy   │ ⬜ New │               │ │
│  │ G12_Bio_U1_Q003   │ Hard   │ 🔴 ✗  │ ⭐           │ │
│  │ G12_Bio_U1_Q004   │ Medium │ ⬜ New │               │ │
│  │ ...                                                 │ │
│  └──────────────────────────────────────────────────────┘ │
├──────────────────────────────────────────────────────────┤
│  🏠 Bio > Gr12 > Unit1          [Start Practice →]       │
└──────────────────────────────────────────────────────────┘
```

#### Flashcard View

```
┌──────────────────────────────────────────────────────────┐
│ ← Back           🃏 Flashcards: Physics Unit 1          │
│                    Card 3 of 24                           │
├──────────────────────────────────────────────────────────┤
│                                                              │
│                    ┌─────────────────────┐                │
│                    │                     │                │
│                    │  Which quantum      │                │
│                    │  principle limits    │                │
│                    │  the number of       │                │
│                    │  electrons per       │                │
│                    │  orbital?            │                │
│                    │                     │                │
│                    │     [Tap to flip]    │                │
│                    │                     │                │
│                    └─────────────────────┘                │
│                                                              │
│      [👎 Still Learning]              [👍 Know It]        │
│                                                              │
│                  ← Previous    Next →                      │
│                                                              │
│  Progress: ████████░░░░░░░░░░░ 3/24 reviewed              │
├──────────────────────────────────────────────────────────┤
│  Dashboard  ·  Browse  ·  Practice  ·  Exam  ·  More         │
└──────────────────────────────────────────────────────────┘
```

### Mobile Layout

- **Bottom navigation bar**: Dashboard · Browse · Practice · Exam · More (hamburger on overflow)
- Full-screen question cards with swipe left/right gestures
- Floating action button for quick search
- Collapsible filter chips (horizontal scroll)
- Touch-friendly: minimum 44px tap targets on all interactive elements
- Safe area padding for notched devices
- No hover-dependent interactions — everything must work with tap

### Dark Mode

- Support light and dark themes via next-themes
- Follow system preference by default
- Toggle button in header (sun/moon icon)
- Ensure math rendering works in both themes
- All colors must have dark mode counterparts

### Empty States

- No ZIP uploaded: Show a beautiful illustration with "Upload your dataset to get started" and a drag-drop zone
- No questions matching filter: "No questions match your filters. Try adjusting your criteria."
- No progress yet: "Start practicing to see your progress here"
- No bookmarks: "Bookmark questions you find challenging to review later"

### Loading States

- Skeleton loading placeholders for all list/card views
- Progress bar for ZIP upload (with stage text: "Extracting..." → "Repairing..." → "Indexing...")
- Spinner for search operations
- Smooth transitions between loading and content states

---

## Performance Requirements

The app must be extremely fast and responsive:

- **First meaningful paint**: < 1.5s after ZIP is parsed
- **Question card render**: < 100ms per card (instant feel)
- **Search results**: < 200ms for full dataset search
- **Page transitions**: Smooth, no layout shift

Implementation strategies:

- Lazy load question content (only load metadata for lists, full content when viewed)
- Virtual scrolling for long question lists (100+ items)
- Cache parsed data in IndexedDB — never re-parse the ZIP on refresh
- Debounce search input (300ms)
- Pre-render KaTeX CSS eagerly
- Use React.memo for question card components
- Incremental indexing during repair (show progress as questions become available)

---

## Navigation Architecture

The app is a single-page application with the following views (all client-side routing, single route with state management):

| View | Description | Trigger |
|---|---|---|
| **Upload** | ZIP upload + repair pipeline + quality dashboard | First visit or re-upload |
| **Dashboard** | Overview, stats, quick access, activity | Home / main landing |
| **Browse** | Subject → Grade → Unit → Questions explorer | Browse tab |
| **Practice** | Question practice card (filtered or sequential) | Start practice from any entry point |
| **Exam** | Timed exam session + results | Start exam |
| **Flashcards** | Flashcard review per subject/unit | Flashcard tab |
| **Glossary** | Glossary browser | Glossary tab |
| **Revision** | Wrong answer journal, misconception review | Revision tab |
| **Analytics** | Charts, trends, heat map | Analytics tab |
| **Settings** | Theme, keyboard shortcuts help, export/import, re-upload | Settings gear icon |

---

## Accessibility Requirements

- Semantic HTML: `main`, `header`, `nav`, `section`, `article`, `footer`
- ARIA labels on all interactive elements
- Screen reader support: `sr-only` class for decorative elements
- Alt text on all images/illustrations
- Keyboard navigation: all features accessible via keyboard
- Focus management: focus returns to appropriate element after modal/dialog closes
- Color contrast: WCAG AA minimum (4.5:1 for text, 3:1 for large text)
- Question options must be keyboard-selectable (not click-only)

---

## Error Handling

- Invalid ZIP file: Clear error message "The file you uploaded is not a valid ZIP archive"
- ZIP without data folder: "Could not find a 'data' folder in the ZIP. Please check the file structure"
- All files unrecoverable: "None of the files could be parsed. The data may be severely corrupted"
- Partial repair: "234 of 479 files parsed successfully. 245 files were repaired. 0 files could not be recovered."
- IndexedDB quota exceeded: Warn student, suggest exporting progress and clearing data
- Browser does not support IndexedDB: Graceful fallback message

---

## Technical Quality

- TypeScript throughout with strict typing
- Modular component architecture
- Clean separation: data layer / business logic / UI components
- Secure file upload handling (validate ZIP structure, no path traversal)
- Careful with untrusted JSON content (sanitize before rendering)
- XSS prevention: never use `dangerouslySetInnerHTML` on user-controlled content; sanitize all question text before rendering
- Maintainable, scalable, production-ready code

---

## Final Deliverables

Deliver a complete single-page web application with:

1. ✅ ZIP upload with drag-and-drop
2. ✅ Multi-stage JSON repair pipeline (handles all 33% broken files)
3. ✅ Data quality dashboard with repair statistics
4. ✅ KaTeX math rendering (handles escaped and unescaped LaTeX)
5. ✅ Beautiful responsive dashboard with stats and quick access
6. ✅ Hierarchical dataset explorer (Subject → Grade → Unit → Questions)
7. ✅ Question practice mode with keyboard shortcuts
8. ✅ Tiered explanation system (Beginner / Intermediate / Advanced)
9. ✅ Full-text search with faceted filters
10. ✅ Timed exam mode with results review
11. ✅ Progress tracking persisted in IndexedDB
12. ✅ Flashcard mode using built-in flashcard data
13. ✅ Glossary browser using built-in glossary data
14. ✅ Revision mode with wrong answer journal
15. ✅ Custom practice session builder
16. ✅ Analytics dashboard with charts
17. ✅ Favorites/bookmarks system
18. ✅ Question notes (personal annotations)
19. ✅ One-click copy, Google search, share actions
20. ✅ Dark mode support
21. ✅ Keyboard shortcuts
22. ✅ Print/export question papers
23. ✅ Spaced repetition scheduling
24. ✅ Offline support after first load
25. ✅ Export/import progress
26. ✅ Mobile-first responsive design
27. ✅ Sticky footer on all screens
28. ✅ Accessible (WCAG AA)
29. ✅ Data re-upload capability
30. ✅ Polished, production-level code

---

## Final Instruction

Do not build a generic file viewer. Do not build a basic admin dashboard.

Build a complete, premium exam-prep learning platform from the ZIP dataset. The app must feel like a professional educational product — polished, fast, and genuinely useful for a student preparing for their national university entrance exams.

The repair pipeline is critical. One-third of the data is broken. The app must recover as many questions as possible and show the student exactly what was recovered and what could not be saved.

Math rendering is critical. Almost every question contains LaTeX. The app must render all math correctly, handling both properly escaped and improperly escaped LaTeX.

The student experience is the priority. Every design decision should serve the goal of helping a student study more effectively, understand their weak areas, and prepare confidently for their exams.

If any schema details are missing or ambiguous, infer them carefully from the actual data structure and build flexible components that handle variation gracefully.
