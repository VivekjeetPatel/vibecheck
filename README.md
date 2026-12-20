# VibeCheck — AI-Powered Idea Structuring & Coding Prompt Generator

> **"Don't just imagine it. Structure it. Prompt it. Build it."**

VibeCheck transforms raw, unstructured software ideas into comprehensive 20-section project specifications and implementation-ready coding prompts tailored for modern AI coding editors (**Google Antigravity**, **Cursor**, **Windsurf**, **Claude Code**, **GitHub Copilot**, and **Universal Coding Agents**).

---

## Architecture

```text
React + Vite + TypeScript + Tailwind CSS (client/)
                    │
                    ▼  /api/*
Node.js + Express + TypeScript (server/)
   ├── Idea Analysis Service          (15 discovery dimensions)
   ├── Question Generation Service    (dynamic progressive Q&A + help mode)
   ├── Answer Evaluation Service      (ambiguity & contradiction detection)
   ├── Specification Service          (20-section spec: confirmed / inferred / unresolved)
   └── Prompt Generation Service      (editor-specific & universal prompts)
                    │
         ┌──────────┴──────────┐
         ▼                     ▼
  Google Gemini API    Supabase PostgreSQL
  (@google/genai)      (+ local JSON fallback for dev)
```

---

## Quick Start

### 1. Install Dependencies

```bash
npm run install:all
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` in the repository root (or `server/.env`) and add your **Google Gemini API key**:

```env
PORT=3001
CLIENT_ORIGIN=http://localhost:5173
GEMINI_API_KEY=your_actual_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_TIMEOUT_MS=60000
```

> **Security:** `GEMINI_API_KEY` is used **only** on the Express backend and is never bundled into the frontend. Never commit `.env` to Git.

### 3. (Optional) Configure Supabase PostgreSQL Persistence

1. Create a Supabase project.
2. Open the **SQL Editor** in Supabase and run [`supabase/schema.sql`](./supabase/schema.sql).
3. Add these variables to `.env`:

```env
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

If Supabase environment variables are omitted, VibeCheck automatically falls back to local JSON persistence (`server/data/store.json`) and browser `localStorage` so you can run and recover sessions locally immediately.

### 4. Run Development Servers

```bash
npm run dev
```

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:3001
- **Health Check:** http://localhost:3001/api/health

### 5. Build for Production

```bash
npm run build
npm run start
```

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Health status, Gemini config status (no secrets), storage mode |
| `GET` | `/api/projects` | List all saved projects |
| `GET` | `/api/projects/:id` | Retrieve a full project record |
| `PUT` | `/api/projects/:id` | Persist edits to project metadata, specification, or prompt |
| `DELETE` | `/api/projects/:id` | Delete a project |
| `POST` | `/api/idea/analyze` | Analyze raw idea across all 15 discovery dimensions |
| `POST` | `/api/idea/generate-questions` | Dynamically generate contextual progressive questions |
| `POST` | `/api/idea/answer` | Evaluate answer, detect contradictions, queue follow-up |
| `POST` | `/api/idea/help` | Beginner explanation & tailored examples ("I need help answering this") |
| `POST` | `/api/project/generate-specification` | Generate 20-section specification with certainty tagging |
| `POST` | `/api/project/refine-section` | Regenerate or refine a single specification section |
| `POST` | `/api/project/generate-prompt` | Compile editor-specific or universal coding prompt |
| `POST` | `/api/project/improve-prompt` | Generate an upgraded version of the current prompt |

---

## Visual Design Identity

- **Primary Orange:** `#F04B2B`
- **Primary Black:** `#171613`
- **Cream Background:** `#F3F0E7`
- **Accent Yellow:** `#F3C744`
- **White:** `#FFFFFF`
- **Typography:** `Anton` (condensed display headings), `DM Sans` (body), `JetBrains Mono` (prompt editor & metadata)

---

## Deployment Checklist

1. **Backend (`server/`):** Deploy to Render, Railway, Fly.io, or Cloud Run.
   - Build command: `npm --prefix server install && npm --prefix server run build`
   - Start command: `npm --prefix server run start`
   - Set environment variables: `GEMINI_API_KEY`, `GEMINI_MODEL`, `CLIENT_ORIGIN`, and optionally `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`.
2. **Frontend (`client/`):** Deploy to Vercel, Netlify, or Cloudflare Pages.
   - Build command: `npm --prefix client install && npm --prefix client run build`
   - Output directory: `client/dist`
   - Configure reverse proxy / rewrite for `/api/*` pointing to your deployed backend URL (or update Vite/host rewrite rules).
3. **Database:** Run `supabase/schema.sql` in Supabase SQL Editor. Enable Row Level Security policies if adding user accounts in a future version.

