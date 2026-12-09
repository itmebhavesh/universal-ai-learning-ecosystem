# Universal AI Learning Ecosystem

A lightweight, accessible, privacy-first educational platform for students and self-learners. Built with React 19, Vite 6, TypeScript 5.7, and client-side PDF processing to run smoothly on modest hardware (8 GB RAM, Intel i3, Windows 10) without local LLMs or paid cloud dependencies.

## Tech Stack

- **Frontend**: React 19 + TypeScript 5.7 + Vite 6 + Lucide React
- **Styling**: Lightweight CSS (`src/index.css`) with warm editorial design tokens and responsive desktop (`1440x900`) and mobile (`390x844`) layouts
- **Client-Side Document AI**: `pdfjs-dist` Web Worker text extraction + browser IndexedDB (`uale_document_store_v1`)
- **Server-Side AI Endpoint**: Node HTTP handler (`server/aiTeacherHandler.mjs`) mounted in Vite middleware (`vite.config.ts`) with Safe Demo Mode and `@google/genai` (Google Gemini API)

## Quick Start (Local Development)

Prerequisites: **Node.js** (v18+ recommended, tested on Node v26) and **npm**.

**Safe Demo Mode works out of the box without any API key.** If you want to test locally without configuring Gemini, you can skip Step 2.

### 1. Install Dependencies

```bash
npm install
```

### 2. Optional: Configure Environment for Google Gemini

On **Windows PowerShell**:

```powershell
Copy-Item .env.example .env.local
```

On **macOS / Linux / Git Bash**:

```bash
cp .env.example .env.local
```

Edit `.env.local` (or `.env`) only if you want to activate Gemini instead of Safe Demo Mode:

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=your_google_ai_studio_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

### 3. Start the Development Server

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

### Verification & Preview Commands

```bash
npm run typecheck
```

```bash
npm run build
```

```bash
npm run preview
```

## Environment Variables (`.env.example`)

All secrets stay strictly server-side in `.env` or `.env.local` (both ignored by `.gitignore`; **never** prefix secret variables with `VITE_`).

| Variable | Default in `.env.example` | Description |
| --- | --- | --- |
| `AI_PROVIDER` | `demo` | `demo` for Safe Demo Mode (offline, no API key required) or `gemini` for Google Gemini |
| `GEMINI_API_KEY` | *(empty)* | Server-side Google AI Studio API key (kept out of frontend code and Git) |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Tested Gemini model ID (`gemini-3.5-flash` and `gemini-3.8-flash` can also be configured) |

> **Gemini Free Tier Note**: Gemini API usage is subject to Google's current Free Tier quotas, rate limits, and model availability. Unlimited or permanently free API access is not guaranteed.

## Architecture & Deployment Scope

- **Local Development & Preview Middleware**: `POST /api/ai-teacher` and `GET /api/ai-teacher/status` currently run inside Vite's dev and preview server middleware (`configureServer` and `configurePreviewServer` in `vite.config.ts`).
- **Production Hosting**: Production deployment is **not** implemented yet. Hosting this app publicly requires mounting `handleAiTeacherRequest` and `handleAiTeacherStatusRequest` (`server/aiTeacherHandler.mjs`) on a standalone Node.js server or serverless backend function alongside the static `dist/` frontend bundle.

## Project Structure

```text
learning/
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── README.md
├── tsconfig.json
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
    ├── main.tsx
    ├── vite-env.d.ts
    ├── components/
    │   ├── ai/
    │   │   ├── DocumentConsentModal.tsx
    │   │   └── SageMarkdown.tsx
    │   ├── dashboard/
    │   ├── layout/
    │   └── ui/
    ├── data/
    │   └── mockData.ts
    ├── sections/
    │   ├── AiTeacher.tsx
    │   ├── CommunitySection.tsx
    │   ├── GameLearning.tsx
    │   ├── HomeDashboard.tsx
    │   ├── LearnSection.tsx
    │   ├── ProgressSection.tsx
    │   └── StudyLocker.tsx
    ├── types/
    │   └── learning.ts
    └── utils/
        ├── documentRetrieval.ts
        ├── documentStore.ts
        ├── learningActivity.ts
        ├── pdfExtractor.ts
        └── studyContextCatalog.ts
```

## Implemented Features & Known Limitations

### 7 Modules

1. **Home Dashboard**: Student academic context, universal search across modules, suggested topic chips, Continue Learning cards, Quick Actions, and Recent Resources.
2. **AI Teacher (Sage)**: Conversational study workspace supporting Concept, Socratic, and Quiz modes in English, हिंदी, and ગુજરાતી, Markdown rendering, Safe Demo Mode, and Gemini API integration. Voice/microphone input is **not yet implemented** (`Coming Soon`).
3. **My Study Locker**: Academic folder tree (`College -> Course -> Semester -> Subject -> Folders`), custom folders, private notes, local file metadata (`uale_study_locker_v1`), and client-side PDF text extraction. Seeded sample entries in `src/data/mockData.ts` are metadata-only.
4. **Learn Explorer**: Topic search, category filtering, learning paths, resource type tabs, custom learning paths, and Save to Study Locker.
5. **Game Learning**: Categories, difficulty filters, multi-question quizzes with explanations, Daily Brain Booster, XP/leveling, and achievements persisted in `uale_game_learning_v1`.
6. **Progress Dashboard**: Live metrics computed from Game Learning and recorded activity timestamps (`uale_learning_activity_v1`), period filters (`This Week`, `This Month`, `All Time`), and strengths/practice insights.
7. **Community**: **Demonstration feature only** using static/mock study groups and public library items (`src/sections/CommunitySection.tsx`).

### Document AI Privacy & Retrieval Behavior

- **Local PDF Extraction (`src/utils/pdfExtractor.ts`, `src/utils/documentStore.ts`)**: Extracts selectable text page by page in a lazy-loaded `pdfjs-dist` Web Worker (capped at 15 MB file size, 120 pages, and 500,000 characters) and stores pages privately in IndexedDB (`uale_document_store_v1`), keeping `localStorage` metadata-only.
- **No OCR for Scanned PDFs**: Image-only / scanned PDFs without selectable text are flagged as `Scanned PDF / No selectable text` and cannot be indexed without OCR.
- **Explicit Session Consent & Revocation (`src/components/ai/DocumentConsentModal.tsx`)**: Document selection and consent start disabled by default, reset on browser refresh, and can be revoked anytime via **Stop Sharing** or **Remove Context**. `POST /api/ai-teacher` independently enforces `documentConsentConfirmed === true`.
- **Lexical Retrieval Limitations (`src/utils/documentRetrieval.ts`)**: Retrieves up to 5 excerpts (`<= 1,200` chars each, `<= 4,000` chars total) using client-side lexical/keyword matching rather than vector embeddings. Synonym-only or cross-language queries that share few exact terms with an English PDF may return `No Match Found` in the **Source Reference Area**.
- **AI Teacher Core Principles**: Patient, humble, respectful, gender-neutral guidance; strict learning discipline; zero shaming; safe, age-appropriate responses.

## Hackathon Demo Journey

1. Open **Home Dashboard** (`http://localhost:5173/`) to review student context, search, and learning progress.
2. Open **My Study Locker**, upload a selectable-text PDF, confirm `Indexed · N pages`, and preview extracted pages stored locally in IndexedDB.
3. Open **AI Teacher (Sage)** and ask a general question using Gemini (`gemini-3.5-flash-lite`) or Safe Demo Mode.
4. Select the indexed Study Locker PDF, click **Review & Enable Sharing**, and accept the explicit consent dialog.
5. Ask a question grounded in the PDF and inspect inline citations (`[filename, p. N]`) plus supporting snippets in the **Source Reference Area**; click **Stop Sharing** to confirm immediate revocation.
6. Open **Game Learning**, complete a challenge or Daily Brain Booster, and earn XP.
7. Open **Progress Dashboard** to confirm updated XP, challenge completion, accuracy, and recent activity timeline.

## Pre-Submission Checklist

- [x] Verify the public GitHub repository targets branch `main`
- [x] Confirm `.env` and `.env.*` (except `.env.example`) are ignored by `.gitignore` and contain zero committed credentials
- [x] Confirm `.env.example` contains placeholder settings only (`AI_PROVIDER=demo`, empty `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`)
- [x] Confirm no private student documents or extracted PDF texts are committed or logged
- [x] Verify tracked repository footprint (excluding `node_modules/`, `dist/`, `.env`, `.env.*`, and `*.tsbuildinfo`) remains well under 10 MB
- [x] Verify `npm run typecheck` and `npm run build` pass with zero errors
