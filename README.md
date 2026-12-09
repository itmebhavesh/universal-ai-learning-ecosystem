# Universal AI Learning Ecosystem

A lightweight, accessible, privacy-first educational platform for students and self-learners. Built with React 19, Vite 6, TypeScript 5.7, and client-side PDF processing to run comfortably on modest hardware (8 GB RAM, Intel i3, Windows 10) with zero paid dependencies.

## Tech Stack

- **Frontend**: React 19 + TypeScript 5.7 + Vite 6 + Lucide React icons
- **Styling**: Lightweight CSS (`src/index.css`) with warm editorial design tokens and responsive desktop (`1440x900`) & mobile (`390x844`) layouts
- **Client-Side Document AI**: `pdfjs-dist` Web Worker text extraction + browser IndexedDB (`uale_document_store_v1`)
- **Server-Side AI Layer**: Node HTTP / Vite middleware (`POST /api/ai-teacher`, `GET /api/ai-teacher/status`) with Safe Demo Mode and `@google/genai` (Google Gemini Free Tier)

## Quick Start (Run Locally)

Prerequisites: **Node.js** (v18+ recommended, tested on Node v26) and **npm**.

```bash
# 1. Install dependencies
npm install

# 2. Configure environment (optional — Safe Demo Mode works out of the box)
cp .env.example .env.local
# Edit .env.local to set AI_PROVIDER=gemini, GEMINI_API_KEY, and GEMINI_MODEL=gemini-3.5-flash-lite

# 3. Start the local development server
npm run dev
```

Open `http://localhost:5173` in your browser.

### Environment Variables (`.env.example`)

All secrets stay strictly server-side in `.env` or `.env.local` (both ignored by `.gitignore`; **never** prefix keys with `VITE_`).

| Variable | Default | Description |
| --- | --- | --- |
| `AI_PROVIDER` | `demo` | `demo` for Safe Demo Mode (offline, no key needed) or `gemini` for live Gemini API |
| `GEMINI_API_KEY` | *(empty)* | Server-side Google AI Studio API key (kept out of frontend and Git) |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Gemini model ID (verified Free Tier fallback: `gemini-3.5-flash-lite`, `gemini-3.5-flash`) |

### Useful Scripts

```bash
npm run typecheck   # Type-check TypeScript (tsc --noEmit)
npm run build       # Production build (dist/)
npm run preview     # Preview production build with /api/ai-teacher middleware
```

## Project Structure

```text
learning/
├── .env.example
├── .gitignore
├── package.json
├── vite.config.ts
├── server/
│   ├── aiTeacherHandler.mjs
│   ├── citations.mjs
│   ├── systemPrompt.mjs
│   └── providers/
│       ├── teacherProvider.mjs
│       └── geminiTeacherAdapter.mjs
└── src/
    ├── App.tsx
    ├── index.css
    ├── components/
    │   ├── ai/ (DocumentConsentModal, SageMarkdown)
    │   ├── dashboard/
    │   ├── layout/
    │   └── ui/
    ├── data/mockData.ts
    ├── sections/ (HomeDashboard, AiTeacher, StudyLocker, LearnSection, GameLearning, ProgressSection, CommunitySection)
    ├── types/learning.ts
    └── utils/ (documentRetrieval, documentStore, learningActivity, pdfExtractor, studyContextCatalog)
```

## Implemented Modules & Security Model

- **7 Learning Modules**: Home Dashboard, AI Teacher (Sage), My Study Locker, Learn Explorer, Game Learning, Progress Dashboard (live tracking via `uale_learning_activity_v1` & `uale_game_learning_v1`), and Community (demonstration library/groups).
- **Local PDF Extraction & IndexedDB (`src/utils/pdfExtractor.ts`, `src/utils/documentStore.ts`)**: Extracts selectable text page by page inside a lazy-loaded Web Worker (capped at 15 MB, 120 pages, and 500,000 chars) and saves pages privately in IndexedDB (`uale_document_store_v1`) while keeping `localStorage` metadata-only.
- **Explicit Consent & Grounded Citations (`src/utils/documentRetrieval.ts`, `server/citations.mjs`)**: Document selection & consent reset on every browser refresh (`Stop Sharing` revokes immediately). Only up to 5 lexically matched excerpts (`<= 1,200` chars each, `<= 4,000` chars total) are sent when `documentConsentConfirmed === true`, delimited as untrusted reference text, and cited inline as `[filename, p. N]` or `[filename]` in Sage replies and the **Source Reference Area**.
- **AI Teacher Core Principles**: Patient, humble, respectful, gender-neutral tone; strict learning discipline; zero shaming; safe age-appropriate responses across English, हिंदी, and ગુજરાતી.

## Hackathon Demo Journey (End-to-End Flow)

1. Open **Home Dashboard** (`http://localhost:5173/`) to review student context, quick search, and learning progress.
2. Open **My Study Locker**, upload a selectable-text PDF, confirm `Indexed · N pages`, and preview extracted pages stored locally in IndexedDB.
3. Switch to **AI Teacher (Sage)** and ask a general question via Gemini (or Safe Demo Mode).
4. Select the indexed Study Locker PDF, click **Review & Enable Sharing**, and accept the explicit consent dialog.
5. Ask a question grounded in that PDF and inspect inline citations (`[filename, p. N]`) plus supporting excerpts in the **Source Reference Area** (test **Stop Sharing** to confirm immediate revocation).
6. Open **Game Learning**, complete a challenge or Daily Brain Booster, and earn XP/badges.
7. Open **Progress Dashboard** to verify real-time XP, challenge count, accuracy, and activity timeline updates.

## Pre-Submission Checklist

- [ ] Confirm `.env` / `.env.local` are **not** committed (`git status` shows only `.env.example`)
- [ ] Confirm `node_modules/` and `dist/` remain ignored by `.gitignore`
- [ ] Run `npm run typecheck && npm run build` with zero errors
- [ ] Verify total repository size (excluding `node_modules` and `dist`) stays well under 10 MB
