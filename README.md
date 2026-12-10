# Learnova AI

**Learn smarter. Grow further.**

*Your personal AI-powered learning universe.*

A lightweight, privacy-first educational platform built with React 19, Vite 6, TypeScript 5.7, Firebase Authentication (Spark free-tier compatible), and client-side PDF processing—optimized to run smoothly on modest laptops (8 GB RAM, Intel i3, Windows 10) with zero paid dependencies.

## Tech Stack

- **Frontend**: React 19 + TypeScript 5.7 + Vite 6 + Lucide React
- **Authentication**: Firebase Authentication (`firebase/auth` modular Web SDK: Email/Password, Google Sign-In, Password Reset, and persistent sessions)
- **Styling**: Lightweight CSS (`src/index.css`) with a modern blue/indigo/violet EdTech SaaS identity and responsive desktop, tablet, and mobile layouts
- **Client-Side Document AI**: `pdfjs-dist` Web Worker text extraction + UID-isolated browser IndexedDB (`uale_document_store_v1`)
- **AI Backend & Hosting**: Unified Node.js production server (`server/productionServer.mjs`) + Vite dev middleware (`vite.config.ts`) supporting Google Gemini (`@google/genai`), OpenRouter (`/chat/completions`), Safe Demo Mode, and optional Firebase ID token verification (`server/authMiddleware.mjs`)

## Quick Start (Local Development)

Prerequisites: **Node.js** (v18+ recommended, tested on Node v26) and **npm**.

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

On **Windows PowerShell**:

```powershell
Copy-Item .env.example .env
```

On **macOS / Linux / Git Bash**:

```bash
cp .env.example .env
```

#### Server-Side AI Provider Configuration (Node / Render only)
Never prefix `GEMINI_API_KEY` or `OPENROUTER_API_KEY` with `VITE_`:

```env
# Use "gemini", "openrouter", or "demo"
AI_PROVIDER=demo

GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite

OPENROUTER_API_KEY=
OPENROUTER_MODEL=openrouter/free
```

#### Firebase Authentication Setup (Free Spark Plan)
1. Open [Firebase Console](https://console.firebase.google.com/) and select your Spark-plan project (e.g., `learning-ecostudents`).
2. Go to **Authentication → Sign-in method** and enable **Email/Password** and **Google**.
3. Go to **Authentication → Settings → Authorized domains** and make sure `localhost` and your Render production domain (e.g., `your-app.onrender.com`) are listed.
4. Go to **Project Settings → Your Apps (Web App)** and copy your Web SDK config into `.env`:

```env
VITE_FIREBASE_API_KEY=your_web_api_key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_APP_ID=your_web_app_id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id

# Optional: set on server to enforce Firebase ID token verification on /api/ai-teacher
FIREBASE_PROJECT_ID=your-project
```

> **Security Note**: `VITE_FIREBASE_*` values identify your Firebase client app in browser code and rely on Firebase Authorized Domains + Security Rules (`firestore.rules`). Private AI keys (`GEMINI_API_KEY`, `OPENROUTER_API_KEY`) stay strictly server-side and are never placed in `VITE_*` variables.

### 3. Run Locally & Build

```bash
npm run dev       # Local development (http://localhost:5173)
npm run typecheck # TypeScript verification
npm run build     # Production build -> dist/
npm start         # Production Node server (serves dist/ + /api/ai-teacher)
```

## Render Web Service Deployment

- **Service Type**: Node.js Web Service (Free tier compatible)
- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm start`
- **Environment Variables** in Render Dashboard:
  - `AI_PROVIDER` (`gemini`, `openrouter`, or `demo`)
  - `GEMINI_API_KEY` / `GEMINI_MODEL` (if using Gemini)
  - `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` (if using OpenRouter)
  - `FIREBASE_PROJECT_ID` (optional, enables server-side Bearer token verification)
  - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` *(required at build time for live Firebase Auth)*
- Remember to add your `*.onrender.com` hostname to Firebase **Authentication → Settings → Authorized domains**.

## User Data Isolation & Privacy

- Public routes: `/`, `/login`, `/signup`, `/forgot-password`
- Protected dashboard routes: `/dashboard`, `/ai-teacher`, `/study-locker`, `/learn-explorer`, `/game-learning`, `/progress`, `/community`, `/onboarding`
- All `localStorage` keys (`uale_student_profile_v1`, `uale_study_locker_v1`, `uale_ai_teacher_v1`, `uale_learn_explorer_v1`, `uale_game_learning_v1`, `uale_learning_activity_v1`) and IndexedDB document records (`uale_document_store_v1`) are isolated per authenticated user `uid`.
- Legacy pre-auth local data is safely migrated once to the first signed-in student on that browser without sharing it across other accounts.
- `firestore.rules` restricts any Firestore collections under `users/{userId}` strictly to `request.auth.uid == userId`.
- Document excerpts are sent to Gemini or OpenRouter **only** when explicitly consented per session via `DocumentConsentModal`.

## Implemented Features & Limitations

1. **Public Landing Page, Auth & Onboarding**: Responsive SaaS landing page, Sign Up, Log In, Google Sign-In, Forgot Password, new-student onboarding, and Account Settings/Logout.
2. **Home Dashboard**: Academic summary, universal module search, suggested topic chips, Continue Learning, Quick Actions, and Recent Resources.
3. **AI Teacher (Sage)**: ChatGPT-quality Markdown & math rendering, syntax-highlighted code blocks, Concept/Socratic/Quiz modes, English/हिंदी/ગુજરાતી support, Gemini + OpenRouter + Safe Demo providers, and grounded citations (`[filename, p. N]`). Voice input remains `Coming Soon`.
4. **My Study Locker**: Academic hierarchy, private notes, PDF upload + IndexedDB page extraction (`<= 15 MB`, `<= 120 pages`). Image-only/scanned PDFs require selectable text (paid OCR is disabled).
5. **Learn Explorer**: Roadmaps, resource filtering, custom topics, and Save to Study Locker.
6. **Game Learning & Progress Dashboard**: Quizzes, XP levels, Daily Brain Booster, and timestamped analytics.
7. **Community**: Demonstration showcase using sample study group data.
