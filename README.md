# ResumeMuseAI

**Your resume, finds its muse.**

A completely free, AI-powered resume maker that runs in your browser. No accounts, no email collection, no payments, no feature gates — ever. Your resume is stored **only on your device**, and every AI request is fully under your control: you see exactly what would change before anything is applied.

**21 original ATS-aware templates · DOCX/ODT import · PDF & DOCX export · AI enhancement & job-description tailoring · quality analysis · multiple resume versions**

**Live:** https://resumemuseai.vercel.app · **Repo:** https://github.com/rajesh-v-github/resumemuseai

---

## Table of contents

- [Why ResumeMuseAI](#why-resumemuseai)
- [Features](#features)
- [Privacy & data handling](#privacy--data-handling)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [AI configuration](#ai-configuration)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Deployment (Vercel)](#deployment-vercel)
- [Limitations & honest notes](#limitations--honest-notes)
- [License](#license)

---

## Why ResumeMuseAI

Most resume builders lock basic features behind accounts and subscriptions, upload your career history to their servers, and hand you a screenshot-quality PDF. ResumeMuseAI does the opposite:

| | ResumeMuseAI | Typical builders |
|---|---|---|
| Price | **Free, all of it** | Freemium paywalls |
| Account | **None** | Email required |
| Your data | **Stays in your browser** | Uploaded to servers |
| PDF | **Real text, clickable links** | Often flattened images |
| AI | **You approve every change** | Opaque "improve" buttons |
| Source | Open, inspectable | Closed |

---

## Features

### Import — never lose content
- Upload **DOCX or ODT** files; parsing happens entirely in your browser (JSZip-based, no server round-trip).
- Full structure extraction: headings, paragraphs, bullet lists, bold runs, **hyperlinks** (relationship targets are resolved back to real URLs).
- Recognizes contact info, summary, experience, education, skills, projects, certifications, custom sections, dates (`YYYY-MM`, `MMM YYYY`, ranges, present/current), locations, and **professional profile links** (LinkedIn, GitHub, GitLab, portfolio, Stack Overflow, Behance, Dribbble, Kaggle, Google Scholar, ORCID, X, custom).
- A **review screen** shows exactly what was found before you commit — nothing is silently discarded.

### Build — guided, from scratch or imported
- Section-by-section guided form with smart placeholders and per-entry add/remove/reorder.
- **Profile links as first-class fields**: repeatable rows with platform picker, automatic URL normalization, `rel="noopener noreferrer"`, and per-link visibility toggles.
- **Multiple resume versions**: create, duplicate, rename, switch, delete. Great for tailoring per application.
- Everything auto-saves to `localStorage` (your device only), with **undo/redo** coalesced per field.

### Design studio
- Side-by-side editing: change content in the form or **directly on the preview** (inline `contenteditable`, Enter to commit, Esc to revert).
- **21 original templates**, one shared rendering engine, consistent print output:

  `classic` · `modern` · `executive` · `corporate` · `technical` · `creative` · `academic` · `fresh` · `twocol` · `ats` · `vivid` · `royal` · `emerald` · `crimson` · `ocean` · `sunset` · `graphite` · `goldline` · `berry` · `forest` · `azure`

- Template switching with zero data loss, zoom control, and responsive layouts (desktop side-by-side, mobile drawer).
- Live A4 preview that matches the exported PDF page-for-page (same render tree, print CSS).

### AI assistance — honest by design
Natural-language instruction box plus one-click actions:

- **Generate with AI** — one-click professional summary generated from your headline and resume facts (form → Professional Summary).
- **Enhance** — rewrites your summary/experience bullets for clarity and impact.
- **Edit by instruction** — e.g. *"make the summary shorter and more technical"*.
- **Tailor to a job description** — pastes a JD and aligns wording/keywords to it.
- **Suggest profile links** for your role.

Every AI response is a list of **discrete, labeled changes** (`path`, before → after, rationale). You **accept or reject each one individually**, with full undo afterwards. The AI only ever receives your *professional content* — **never your name, email, phone, or address** (see Privacy).

### Quality analysis (local, no pseudo-scoring)
- Resume health checklist: contact completeness, quantified bullets, summary presence, length, section coverage, profile links, date consistency, skill presentation.
- **Job-description keyword matching**: missing/matched keywords with frequencies, overlap %, and gap suggestions. Explicitly framed as guidance — **no "ATS score" theater**.

### Export
- **PDF**: A4 pages, real selectable text, **clickable hyperlinks**, print-CSS rendered from the same preview tree — never screenshots. Filename: `FirstName-LastName-Resume.pdf`.
- **DOCX**: generated via the `docx` library from the same template spec — headings, bullets with real numbering, bold runs, and **working external hyperlinks** (URLs written to `word/_rels/document.xml.rels`).
- Page count indicator while editing (guide, not a guarantee).

---

## Privacy & data handling

- **No accounts, no emails, no phone numbers, no analytics, no trackers, no cookies.**
- Uploads are parsed **in your browser**; file content is never sent to our servers.
- Your resumes live in `localStorage` (`resumemuseai:session:v1`) on your device. **Clear my data** (landing page) and **Delete all** (studio) wipe it instantly.
- **External AI processing is disclosed, opt-in, and minimal**: only when you press an AI button does your *professional content* (summary, experience, education, skills, projects, links — stripped of name/email/phone/address) get sent server-side to the configured AI provider over HTTPS. Nothing is stored by the app.
- No server-side database exists. There is nothing to breach, sell, or subpoena from our side.

Full details: [`/privacy`](./src/app/privacy/page.tsx).

---

## Tech stack

Everything is open-source and free; the app itself has **zero required paid services**.

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 16** (App Router, TypeScript) | Mature, OSS, great DX |
| Styling | **Tailwind CSS 4** | OSS utility CSS |
| State | **Zustand** (persist middleware) | Small, OSS, localStorage-friendly |
| Validation | **Zod** | OSS, server-side schema validation for AI payloads |
| DOCX/ODT parsing | **JSZip** + hand-rolled extractors | Client-side, privacy-first (no upload) |
| DOCX export | **docx** | Pure-TS OOXML writer with real hyperlinks |
| Icons | **lucide-react** | OSS |
| Tests | **Vitest + Playwright (Chromium)** | Unit + real browser E2E |

**AI (optional):** any of **Groq** (default), OpenAI, OpenRouter, or Google Gemini — all have free or low-cost tiers. AI is the only feature that needs an API key; everything else works with no configuration.

---

## Getting started

```bash
git clone https://github.com/rajesh-v-github/resumemuseai.git
cd resumemuseai
npm install
npm run dev        # http://localhost:3000
```

Production build:

```bash
npm run build
npm run start      # serves the production build
```

No environment variables are required to run the app (AI features show a clear "not configured" message until you add a key).

---

## Environment variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `AI_PROVIDER` | no | `groq` | `groq` \| `openai` \| `openrouter` \| `gemini` |
| `AI_API_KEY` | for AI | — | **Server-side only** — never shipped to the browser |
| `AI_MODEL` | no | provider default | Override the model id |

**Security note:** AI credentials live only in server environment variables and are used exclusively by the `/api/ai` route. There is no mechanism for them to reach client bundles.

---

## AI configuration

Examples (`.env.local`):

```bash
# Groq — free tier, fast (default)
AI_PROVIDER=groq
AI_API_KEY=gsk_...

# OpenAI
AI_PROVIDER=openai
AI_API_KEY=sk-...
AI_MODEL=gpt-4o-mini

# OpenRouter — one key, many models
AI_PROVIDER=openrouter
AI_API_KEY=sk-or-...

# Google Gemini
AI_PROVIDER=gemini
AI_API_KEY=...
AI_MODEL=gemini-2.0-flash
```

Without a key, every other feature (import, editing, templates, analysis, export, versions) continues to work; AI buttons surface the configuration error inline.

---

## Testing

```bash
npm test           # 51 unit tests (parsing, editing, quality, export, store logic)
npm run test:e2e   # 6 Playwright journeys — requires a running server (see below)
npm run test:all   # everything
```

E2E expects a production server on `http://localhost:3000`:

```bash
npm run build && npm run start &
npm run test:e2e
```

Covered journeys: landing page (21 templates, CTAs, zero page errors), privacy page, **scratch → form → studio → inline edit → undo → template switch → analysis → AI error handling → versions → DOCX download → persistence**, **DOCX upload → review → import → studio**, unsupported-file rejection, and a 390 px mobile pass (hamburger nav + studio drawer).

---

## Project structure

```
src/
  app/
    page.tsx              # Landing
    create/page.tsx       # Method chooser → guided form / upload review
    editor/page.tsx       # Design studio (route guard)
    privacy/page.tsx      # Privacy & data handling
    api/ai/route.ts       # Server-side AI proxy (zod-validated, key never exposed)
  lib/
    model.ts              # ResumeDoc types, factories, migration
    store.ts              # Zustand session store (persist, undo/redo, versions)
    parse/                # DOCX/ODT readers (JSZip) + section/link extractors
    ai/                   # Provider clients, prompts, change schema
    analysis/             # Quality checklist + JD keyword matching
    editing.ts            # Path grammar: apply/read any field by path
    export/docx.ts        # DOCX writer driven by template specs
  components/
    templates/            # 10 specs + shared ResumeView render engine
    studio/               # Design studio shell + panels (design/AI/analyze/versions/export)
    form/sections.tsx     # Guided form sections
    export/PrintPortal.tsx# A4 print portal for PDF export
tests/                    # Vitest unit tests + Playwright E2E
```

---

## Deployment (Vercel)

1. This repository is on GitHub at `rajesh-v-github/resumemuseai` (push to redeploy; the connected Vercel project builds `main` automatically on demand).
2. In Vercel: **New Project → Import the repo → Framework preset: Next.js** (zero config).
3. *(Optional, for AI)* add `AI_PROVIDER` / `AI_API_KEY` (+ optional `AI_MODEL`) under **Settings → Environment Variables**, then redeploy.
4. Done — no databases, no build-time secrets, no special routes.

---

## Limitations & honest notes

- **Storage is per-browser/per-device** (no sync) — that's the privacy trade-off. Export DOCX/PDF backups or create versions deliberately.
- **PDF export opens the browser print dialog** ("Save as PDF") — this is what guarantees real text and clickable links rather than a rasterized screenshot.
- **Page-count indicator is a guide**; final pagination depends on font metrics of the PDF viewer.
- **Quality analysis and keyword matching are heuristics**, not admissions promises — no tool can guarantee an ATS outcome, and we refuse to pretend otherwise.
- **AI suggestions can be wrong**; that's why every change is a visible, rejectable proposal and why your facts are never invented — the prompts instruct the model to only work with provided content, but always read before accepting.
- Old `.doc` (binary Word 2003) files are not parsed — open in Word/LibreOffice and "Save as .docx" first (the upload screen says so).

---

## License

[MIT](./LICENSE) — free to use, study, and self-host.
