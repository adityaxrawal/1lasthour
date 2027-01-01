<div align="center">

# 1lasthour — Frontend (`prod-fe`)

**Your last hour before the exam. Make it count.**

A production React 19 + Vite single-page application delivering the CFA Level I curriculum, FSRS spaced-repetition flashcards, KaTeX formula rendering, and a personalized study plan — zero sign-up required.

<p>
  <img alt="React 19" src="https://img.shields.io/badge/React-19.2-2f6db4?style=flat-square&logo=react&logoColor=white" />
  <img alt="Vite 8" src="https://img.shields.io/badge/Vite-8.2-5b8bc5?style=flat-square&logo=vite&logoColor=white" />
  <img alt="Tailwind CSS v4" src="https://img.shields.io/badge/Tailwind_CSS-4.1-0ea5e9?style=flat-square&logo=tailwindcss&logoColor=white" />
  <img alt="Node 22.19" src="https://img.shields.io/badge/Node-22.19-146b3a?style=flat-square&logo=node.js&logoColor=white" />
  <img alt="pnpm 9.15" src="https://img.shields.io/badge/pnpm-9.15-f19a39?style=flat-square&logo=pnpm&logoColor=white" />
  <img alt="Deployed on Vercel" src="https://img.shields.io/badge/Deployed-Vercel-0f172a?style=flat-square&logo=vercel&logoColor=white" />
  <img alt="Private Proprietary" src="https://img.shields.io/badge/License-Proprietary-db5a33?style=flat-square" />
</p>

**[Live App](https://1lasthour.vercel.app)** · **[Companion API (`prod-be`)](https://github.com/adityaxrawal/1lasthour/tree/prod-be)** · **[Branch Policy](.github/BRANCH_MANAGEMENT.md)** · **[PR Template](.github/PULL_REQUEST_TEMPLATE.md)**

</div>

---

## Table of Contents

- [Overview](#overview)
- [Product Capabilities](#product-capabilities)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
  - [System Overview](#system-overview)
  - [API Session & Encryption Flow](#api-session--encryption-flow)
  - [Routing](#routing)
  - [Data Fetching & Batching](#data-fetching--batching)
  - [State Management & Local Persistence](#state-management--local-persistence)
  - [Spaced Repetition Engine (FSRS)](#spaced-repetition-engine-fsrs)
  - [Design System & Theming](#design-system--theming)
  - [Anti-Scraping UX (Client-Side Deterrents)](#anti-scraping-ux-client-side-deterrents)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Scripts Reference](#scripts-reference)
- [Testing & Coverage](#testing--coverage)
- [Performance Budgets](#performance-budgets)
- [Security & Supply Chain](#security--supply-chain)
- [CI/CD Pipeline](#cicd-pipeline)
- [Branch Strategy & Release Workflow](#branch-strategy--release-workflow)
- [Deployment](#deployment)
- [Contributing (Internal)](#contributing-internal)
- [Contact & Security Disclosure](#contact--security-disclosure)
- [License & Trademark Notice](#license--trademark-notice)

---

## Overview

`1lasthour` is a free, login-less study companion built for CFA Level I candidates. All curriculum notes, Learning Outcome Statements (LOS), formulas, and flashcards are served dynamically from a companion Cloudflare Workers API (orphan branch [`prod-be`](https://github.com/adityaxrawal/1lasthour/tree/prod-be) in this repository) and rendered in a fast, theme-aware SPA deployed to Vercel.

**Core Engineering Principles**

- **Zero-account, local-first UX** — Study progress, flashcard scheduling, study-guide selections, and theme preference persist in `localStorage` via a safe, non-throwing storage layer with cross-tab synchronization.
- **No bundled curriculum data** — A custom Vite plugin (`noDataImportPlugin`) blocks direct JSON imports under `/data/` at build time; curriculum and flashcard payloads are fetched strictly over the signed API client.
- **Strict release gates** — Every change to `dev-fe` and `prod-fe` passes secret scanning, type checking, formatting, ESLint (zero warnings), production dependency audit, unit tests with coverage gates, bundle-size enforcement, and Lighthouse CI before merge.

---

## Product Capabilities

| Capability | Details |
| --- | --- |
| **CFA Level I Curriculum** | All 10 topic areas organized into modules and Learning Outcome Statements (LOS) with structured concepts. Level II/III route shells are scaffolded via the shared `CFALevelPage` layout. |
| **KaTeX Formula Rendering** | Mathematical formulas rendered crisply client-side with `katex` / `react-katex`. |
| **LOS Tab Navigation** | Per-module LOS navigator with prev/next controls, color-coded tabs, and deep-linking via `?los=<id>`. |
| **Spaced-Repetition Flashcards** | Powered by `ts-fsrs` at `/flashcards`, `/flashcards/study`, and inside each module via `?view=flashcards`. Supports four card types (`recall`, `trap`, `formula`, `gap`), daily new-card caps, in-set re-queuing, undo, keyboard shortcuts, and swipe gestures. |
| **Personal Study Guide** | Interactive planner at `/study-guide` covering 2027 CFA Level I exam windows, a weighted 300-hour schedule (210 topic hours + 90 practice hours), weekly rhythm breakdown, and topic completion tracking. |
| **Global Search** | Real-time client-side search across topics, modules, concepts, and formulas (`src/utils/searchUtils.js`). |
| **About the Exam & Legal** | Dedicated `/about-exam` guide (structure, weights, timeline), `/privacy-policy`, and `/terms-and-conditions`. |
| **Adaptive Dark / Light Mode** | System-aware theme (`prefers-color-scheme`) with manual toggle persisted to `localStorage`. |
| **Responsive Layout** | Built for desktop study sessions, tablet review, and mobile last-minute revision. |
| **Anti-Scraping UX** | Lightweight client-side deterrents (canvas export blocking, print/shortcut blocks, DevTools blur heuristic, headless-browser checks) paired with server-side request signing. |

> **Note on Cheat Sheets:** Landing and exam-overview pages reference quick-reference cheat sheets; dedicated module cheat-sheet views are currently marked as upcoming in `ComingSoonPage` / `LegacyModuleLayout`.

---

## Tech Stack

| Layer | Technology | Version / Spec |
| --- | --- | --- |
| **UI & Build** | React + Vite | `react ^19.2.0`, `vite ^8.2.6` |
| **Styling** | Tailwind CSS + `clsx` + `tailwind-merge` | `tailwindcss ^4.1.18` (`@tailwindcss/postcss`) |
| **Routing** | React Router | `react-router-dom ^7.18.8` |
| **Server State** | TanStack React Query | `@tanstack/react-query ^5.90.21` |
| **Client State** | Zustand | `zustand ^5.0.11` |
| **Spaced Repetition** | FSRS | `ts-fsrs 5.4.2` |
| **Math Rendering** | KaTeX | `katex ^0.17.0`, `react-katex ^3.1.0` |
| **Icons** | Lucide React | `lucide-react ^1.17.0` |
| **Analytics** | Vercel Analytics | `@vercel/analytics ^2.0.1` |
| **Testing** | Vitest + Testing Library + jsdom | `vitest ^4.1.8`, `@vitest/coverage-v8 ^4.1.8` |
| **Lint & Format** | ESLint (flat config) + Prettier | `eslint ^10.4.1`, `prettier ^3.8.1` |
| **Type Checking** | TypeScript (`tsc` over `jsconfig.json`) | `typescript ^6.0.3` |
| **Bundle Analysis** | `rollup-plugin-visualizer` + custom gate | `dist/stats.html`, `scripts/check-bundle-size.js` |
| **Perf Auditing** | Lighthouse CI | `@lhci/cli 0.15.1` |
| **Secret Scanning** | secretlint | `secretlint ^13.0.2` |
| **Runtime & Package Mgr** | Node.js + pnpm | Node `22.x` (CI pinned to `22.19.0`), `pnpm@9.15.0` |
| **Hosting** | Vercel (SPA mode) | Production branch: `prod-fe` |

---

## Architecture

### System Overview

```mermaid
flowchart LR
  User["Browser (React 19 SPA)"]
  Router["AppRouter (Lazy Routes)"]
  Query["TanStack Query (1h staleTime)"]
  Stores["Zustand Stores + ThemeProvider"]
  Storage["localStorage (createSafeStorage)"]
  SignedFetch["signedFetch (HMAC-SHA256 + AES-GCM)"]
  Worker["Cloudflare Workers API (prod-be)"]
  Analytics["Vercel Analytics"]

  User --> Router
  Router --> Query
  Router --> Stores
  Stores <--> Storage
  Query --> SignedFetch
  SignedFetch <--> Worker
  User --> Analytics
```

### API Session & Encryption Flow

All curriculum and flashcard requests go through [`src/lib/signedFetch.js`](src/lib/signedFetch.js):

```mermaid
sequenceDiagram
  participant App as React Query / API Client
  participant SF as signedFetch
  participant API as Cloudflare Workers API

  App->>SF: Request /api/v1/...
  alt No valid cached session (5s buffer)
    SF->>API: GET /api/v1/session/init
    API-->>SF: { sessionId, signature, expiresAt }
  end
  SF->>SF: Generate nonce + timestamp + 256-bit sessionKey
  SF->>SF: Sign HMAC-SHA256(sessionId + nonce + timestamp + normalizedPath)
  SF->>API: GET with X-Session-Id, X-Nonce, X-Timestamp, X-Request-Signature, X-Session-Key
  alt Response is 401
    SF->>SF: Invalidate session & retry once
  end
  API-->>SF: JSON or encrypted { iv, data } envelope
  opt Encrypted envelope
    SF->>SF: Decrypt with AES-GCM using sessionKey
  end
  SF-->>App: Parsed JSON payload
```

> Concurrent callers share a single in-flight `/session/init` promise. In non-secure local contexts lacking `crypto.subtle` (e.g., LAN mobile testing), signing falls back to `'dev-bypass'` and payload decryption is unavailable.

### Routing

Routes are defined in [`src/router/AppRouter.jsx`](src/router/AppRouter.jsx) with centralized constants in [`src/config/routes.js`](src/config/routes.js). Every page is lazy-loaded via `React.lazy` inside a `<Suspense>` boundary for route-level code splitting.

| Path | Page Component | Shell | Notes |
| --- | --- | --- | --- |
| `/` | `LandingPage` | Standalone | Marketing & entry page |
| `/about-exam` | `AboutExamPage` | Standalone | CFA exam structure, weights, timeline |
| `/study-guide` | `StudyGuidePage` | Standalone | Personal study planner & progress |
| `/flashcards` | `FlashcardsPage` | Standalone | Flashcard dashboard & deck selector |
| `/flashcards/study` | `StudySetPage` | Standalone | Active spaced-repetition study session |
| `/privacy-policy` | `PrivacyPolicyPage` | Standalone | Accordion privacy policy |
| `/terms-and-conditions` | `TermsAndConditionsPage` | Standalone | Terms & conditions |
| `/dashboard` | `DashboardPage` | `Layout` | Curriculum dashboard & global search |
| `/theme-demo` | `ThemeDemo` | `Layout` | Design token preview surface |
| `/cfa` | `CFAPage` | `Layout` | Level selector hub |
| `/cfa/level-1` | `CFALevel1Page` | `Layout` | Level I topic overview |
| `/cfa/level-1/:topicId` | `TopicPage` | `Layout` | Module grid for a topic |
| `/cfa/level-1/:topicId/:moduleId` | `ModulePage` | `Layout` | Supports `?los=<id>` and `?view=flashcards` |
| `/cfa/level-2`, `/cfa/level-2/:topicId`, `.../:moduleId` | Shared `CFALevelPage` / `TopicPage` / `ModulePage` | `Layout` | Level detected dynamically from URL |
| `/cfa/level-3`, `/cfa/level-3/:topicId`, `.../:moduleId` | Shared `CFALevelPage` / `TopicPage` / `ModulePage` | `Layout` | Level detected dynamically from URL |
| `*` | `NotFound` | `Layout` | Fallback 404 page |

### Data Fetching & Batching

- **Curriculum API** (`src/features/cfa/api/cfaApi.js`):
  - `GET /api/v1/topics?level=<1|2|3>`
  - `GET /api/v1/topics/:topicId?level=<1|2|3>`
  - `GET /api/v1/topics/:topicId/modules/:moduleId?level=<1|2|3>`
  - `cleanId()` strips invisible Unicode characters (`U+200B–U+200D`, `U+2060`, `U+FEFF`, `U+00AD`) before encoding IDs into URLs.
- **Flashcards API** (`src/features/flashcards/api/flashcardsApi.js`):
  - `GET /api/v1/flashcards/modules?level=1`
  - `GET /api/v1/flashcards?level=1&modules=<comma-separated refs>`
  - Uses [`createBatchLoader`](src/lib/createBatchLoader.js) to coalesce concurrent module requests into batches of up to **20 modules** (`MAX_MODULES_PER_REQUEST`).
- **Caching** — Curriculum query hooks (`useTopicsQuery`, `useTopicQuery`, `useModuleQuery`) use a **1-hour `staleTime`** to minimize repeat requests during study sessions.

### State Management & Local Persistence

| Layer / Store | Mechanism | Responsibility | `localStorage` Key(s) |
| --- | --- | --- | --- |
| Server cache | TanStack Query (`queryClient.js`) | Topics, modules, LOS, flashcard modules/cards | In-memory |
| Global UI | Zustand (`useAppStore`) | Search overlay open/close state & query | In-memory |
| CFA navigation | Zustand (`useCFAStore`) | Active level, topic, and module | In-memory |
| Study guide | Zustand `persist` (`useStudyGuideStore`) | Selected exam window, weekly hours, completed topics | `1lasthour-study-guide` |
| Flashcards | Zustand + direct storage (`useFlashcardStore`) | Per-module card memory (`stability`, `difficulty`, `dueDay`, `reps`, `lapses`) and active study set | `1lasthour-flashcards:<moduleRef>`, `1lasthour-flashcards-set` |
| Theme | React Context (`ThemeProvider`) | Light/dark preference with `prefers-color-scheme` fallback | `theme` |

**Cross-tab & fault-tolerant persistence**

- [`createSafeStorage`](src/lib/safeStorage.js) wraps `window.localStorage` so strict privacy modes or quota errors never crash the app; failed writes fall back to an in-memory `Map` and expose `isPersistent()` so the UI can warn the user (`NotSavedNotice`).
- Both `useStudyGuideStore` and `useFlashcardStore` re-read storage before applying mutations and subscribe via [`useStorageSync`](src/hooks/useStorageSync.js) so multiple open tabs never overwrite each other's progress.
- [`useToday`](src/hooks/useToday.js) tracks the local calendar day across midnight boundaries and laptop sleep/wake cycles.

### Spaced Repetition Engine (FSRS)

Implemented in [`src/features/flashcards/utils/schedule.js`](src/features/flashcards/utils/schedule.js) using `ts-fsrs` (`5.4.2`):

- **Scheduler parameters:** `request_retention: 0.9`, `maximum_interval: 365`, `enable_short_term: false` (whole-day intervals; intra-session repeats are managed by the study set).
- **Timezone safety:** Dates are normalized to midnight UTC calendar days (`toCalendarDay`) to keep day gaps stable across time zones and DST shifts. Clock-rollback protection clamps `elapsedDays >= 0`.
- **Session rules** ([`flashcardConstants.js`](src/features/flashcards/constants/flashcardConstants.js)):
  - Level I only (`FLASHCARD_LEVEL = 1`); card grades: `again`, `hard`, `good`.
  - `NEW_CARDS_PER_DAY = 10`, `MAX_SET_SIZE = 100`, `LAST_HOUR_SET_SIZE = 20`.
  - Missed cards re-appear after `MISSED_CARD_GAP = 3` cards and rest until tomorrow after `MISSES_BEFORE_REST = 3` misses in a single set.
  - Exam-aware cap: due dates are clamped before `examDay`, and every studied card surfaces once more during the final review window (`FINAL_REVIEW_DAYS = 7`).
- **Concurrency-safe grading:** Every `answerCard` and `undoAnswer` call checks `{ setId, turn }` against storage so double-taps, late swipes, or stale tabs cannot grade the wrong card. Memory updates only apply when a card is new or due.

### Design System & Theming

Tokens flow through three layers:

1. [`src/styles/theme.js`](src/styles/theme.js) — JavaScript theme object (typography, spacing, shadows, breakpoints).
2. [`src/styles/tokens.css`](src/styles/tokens.css) — CSS custom properties for `:root` (light) and `.dark, [data-theme='dark']` (dark).
3. [`tailwind.config.js`](tailwind.config.js) — Maps tokens to semantic Tailwind classes (`bg-bg`, `bg-surface`, `text-ink`, `text-brand`, `text-highlight`, `border-border`, `shadow-card`).

Key palette tokens (verified from `tokens.css`; full specification in `colorscheme.json`):

| Token | Light | Dark | Primary Usage |
| --- | --- | --- | --- |
| `--color-bg` | `#ffffff` | `#0f172a` | Page background |
| `--color-surface` | `#f8fafc` | `#172033` | Cards, panels, sidebars |
| `--color-surface-2` | `#f1f5f9` | `#1e293b` | Hover fills, inputs, zebra rows |
| `--color-brand` | `#2f6db4` | `#4c8fe0` | Authority headings, nav, links |
| `--color-brand-bright` | `#5b8bc5` | `#5b9ef0` | Topic tags, progress bars, non-CTA accents |
| `--color-highlight` | `#db5a33` | `#db5a33` | Primary CTAs, key attention metrics |
| `--color-secondary` | `#f19a39` | `#f19a39` | Secondary accents |
| `--color-amber` | `#f59500` | `#f59500` | Achievement/streak badges |
| `--color-success` | `#146b3a` | `#146b3a` | Mastery / correct answers |
| `--color-error` | `#b82e24` | `#b82e24` | Errors / validation failures |

### Anti-Scraping UX (Client-Side Deterrents)

To add modest friction against casual bulk copying while keeping the platform free and login-less, the app includes layered client-side deterrents:

- **`index.html` canvas export blocker** — Overrides `HTMLCanvasElement.prototype.toDataURL` and `toBlob` unless internal `__allowExport` is set; sets `noarchive, nosnippet` robots meta tags.
- **[`src/hooks/useProtection.js`](src/hooks/useProtection.js)** — Runtime-injected `user-drag: none` / `@media print` block, body `user-select: none`, context-menu/clipboard/drag/select-start blocking, shortcut interception (copy/cut/save/view-source/print/DevTools), and a desktop DevTools window-size blur heuristic.
- **[`src/lib/botDetection.js`](src/lib/botDetection.js)** — Client-side headless browser checks (`navigator.webdriver`, PhantomJS globals, empty `navigator.languages`, zero screen dimensions, inconsistent Notifications permission state).

> **Honest security note:** Client-side checks run inside the user's browser and are always bypassable. They are **not** a security boundary — real API protection lives server-side via session signing, rate limits, bot-check middleware, and validation on `prod-be`. Shortcut/selection blocking and print suppression also carry accessibility and copy-paste trade-offs that may be relaxed in future iterations.

---

## Project Structure

```text
1lasthour/
├── .github/
│   ├── workflows/
│   │   ├── ci.yml                # Main CI pipeline (quality, test, build, lighthouse, gatekeeper)
│   │   └── codeql.yml            # CodeQL SAST (push, PR, weekly schedule)
│   ├── BRANCH_MANAGEMENT.md      # GitHub rulesets & release promotion guide
│   ├── CODEOWNERS                # Review ownership for /.github/
│   ├── PULL_REQUEST_TEMPLATE.md  # PR checklist
│   └── dependabot.yml            # Weekly grouped npm & GitHub Actions updates
├── public/
│   ├── robots.txt
│   └── vite.svg
├── scripts/
│   ├── check-bundle-size.js      # CI bundle gate (500 KB/chunk, 1500 KB total)
│   ├── validate-env.js           # Validates .env / process.env against .env.example
│   ├── validate.js               # 10-stage local pre-deployment orchestrator
│   └── validate.test.js          # Tests for validate.js
├── src/
│   ├── assets/                   # Static images & SVGs
│   ├── components/
│   │   ├── CopyrightFooter.jsx
│   │   ├── ProtectedBlock.jsx
│   │   ├── ProtectedText.jsx
│   │   ├── layout/               # GlobalHeader, Layout, ScrollToTop, StandardPageLayout
│   │   └── ui/                   # Accordion, Badge, Button, Card, CategoryList, CTABlock,
│   │                             #   Divider, Input, Loader, ProgressBar, SearchBar,
│   │                             #   StateMessages, StatsBar, ThemeToggle, ZoomableImageModal
│   ├── config/
│   │   ├── env.js                # Centralized VITE_* access
│   │   └── routes.js             # Route constants & URL builders (?los=, ?view=flashcards)
│   ├── constants/                # Shared constants
│   ├── features/
│   │   ├── cfa/                  # api, components, constants, hooks, pages, store
│   │   ├── dashboard/            # GlobalSearchResults, SectionGroup, DashboardPage
│   │   ├── flashcards/           # api (parseCard), components, constants, hooks, pages,
│   │   │                         #   store (progressStorage, sanitize), utils (FSRS, studySet)
│   │   ├── landing/              # Marketing sections & LandingPage
│   │   ├── misc/                 # NotFound, ThemeDemo
│   │   └── study-guide/          # Study plan constants, pure plan logic, store, StudyGuidePage
│   ├── hooks/                    # useBreadcrumbs, useProtection, useStorageSync, useToday, useZoomPan
│   ├── lib/                      # botDetection, createBatchLoader, safeStorage, signedFetch
│   ├── providers/                # AppProviders, ThemeProvider + storage/utils
│   ├── router/
│   │   └── AppRouter.jsx         # Lazy-loaded route tree
│   ├── services/                 # httpClient, queryClient
│   ├── store/                    # Global Zustand store (search overlay)
│   ├── styles/                   # index.css, tokens.css, theme.js
│   ├── types/                    # JSDoc type definitions (cfa.types.js)
│   ├── utils/                    # calendarDay, cn, searchUtils, tocHelpers, zoomPanHelpers
│   ├── main.jsx
│   └── setupTests.js
├── .browserslistrc
├── .env.example
├── .prettierrc
├── .secretlintrc.json
├── colorscheme.json              # Full brand color specification
├── eslint.config.js              # ESLint 10 flat config
├── index.html                    # Canvas export blocker & meta tags
├── jsconfig.json                 # Path aliases & TS checking
├── lighthouserc.json             # Lighthouse CI thresholds
├── package.json
├── pnpm-lock.yaml
├── postcss.config.js
├── tailwind.config.js
├── vercel.json                   # Vercel build/ignore/SPA rewrite config
├── vite.config.js                # Aliases, visualizer, noDataImportPlugin
└── vitest.config.js              # Vitest + v8 coverage thresholds
```

---

## Getting Started

### Prerequisites

- **Node.js** `22.x` (CI is pinned to `22.19.0`)
- **pnpm** `>= 9.0.0` (`packageManager`: `pnpm@9.15.0`; enable via `corepack enable pnpm`)
- Running instance of the companion Cloudflare Workers API (see orphan branch `prod-be` or `dev-be`), or access to a staging/production API URL

### Local Setup

```bash
# 1. Clone the repository and check out the development branch
git clone https://github.com/adityaxrawal/1lasthour.git
cd 1lasthour
git checkout dev-fe

# 2. Install dependencies strictly from lockfile
pnpm install --frozen-lockfile

# 3. Create your local environment file
cp .env.example .env
# Edit .env to point VITE_API_BASE_URL at your API instance

# 4. Validate required environment variables
pnpm check:env

# 5. Start the Vite dev server (http://localhost:1223)
pnpm dev
```

### Production Build & Preview

```bash
pnpm build
pnpm check:bundle
pnpm preview
```

---

## Environment Variables

All browser-exposed variables use the `VITE_` prefix and are read centrally through [`src/config/env.js`](src/config/env.js). Vite **inlines** `import.meta.env.VITE_*` values at build time.

| Variable | Required | `.env.example` Default | Description |
| --- | --- | --- | --- |
| `VITE_ENV` | Yes | `development` | Runtime environment identifier (`development` or `production`). Falls back to Vite `MODE` if unset. |
| `VITE_API_BASE_URL` | Yes | `http://localhost:8787/api/v1` | Base URL for the Cloudflare Workers backend API. |

> **Never commit `.env` or `.env.*` files** (`.gitignore` excludes them). Note that `src/lib/signedFetch.js` automatically rewrites a `localhost` API hostname to `window.location.hostname` when testing over a LAN.

---

## Scripts Reference

### Development & Build

| Script | Description |
| --- | --- |
| `pnpm dev` | Start Vite dev server on port `1223` |
| `pnpm build` | Create production build in `dist/` (also emits `dist/stats.html`) |
| `pnpm build:fast` | Alias for `vite build` |
| `pnpm preview` | Serve `dist/` locally |
| `pnpm analyze` | Build and open bundle visualizer (`dist/stats.html`) |
| `pnpm lighthouse` | Run Lighthouse CI against `./dist` |
| `pnpm clean` | Remove `dist/` and `node_modules/.vite` |
| `pnpm clean:all` | Remove `dist/` and `node_modules/` |

### Code Quality & Security

| Script | Description |
| --- | --- |
| `pnpm lint` | ESLint with `--report-unused-disable-directives --max-warnings 0 --cache` |
| `pnpm lint:fix` | Auto-fix ESLint issues |
| `pnpm lint:log` | Write ESLint output to `eslint.log` |
| `pnpm format` | Format `src/**/*.{js,jsx,css}` and `scripts/**/*.js` with Prettier |
| `pnpm format:check` | Check Prettier formatting (CI gate) |
| `pnpm typecheck` | Run `tsc -p jsconfig.json --noEmit` |
| `pnpm check:env` | Validate `.env` / `process.env` contains every key from `.env.example` |
| `pnpm check:secrets` | Run `secretlint` across the repository |
| `pnpm check:bundle` | Enforce chunk (`500 KB`) and total (`1,500 KB`) bundle size caps |

### Testing

| Script | Description |
| --- | --- |
| `pnpm test` | Run Vitest in interactive watch mode |
| `pnpm test:run` | Single non-watch Vitest run |
| `pnpm test:ci` | Single run with v8 coverage enforcement |
| `pnpm test:watch` | Explicit watch mode |
| `pnpm test:ui` | Launch Vitest browser UI |

### Local Pre-Deployment Orchestrator (`scripts/validate.js`)

Pure Node.js gatekeeper with 10 sequential stages: `deps`, `security`, `types`, `lint`, `format`, `debug`, `testing`, `build`, `artifacts`, `bundle-size`.

```bash
pnpm validate           # Run all 10 stages (fail-fast)
pnpm validate:dry       # Preview pipeline without executing commands
pnpm validate:fix       # Auto-fix mode (lint:fix + format)
pnpm validate:no-bail   # Run every stage and report full summary at the end

# Advanced CLI flags
node scripts/validate.js --skip=security,testing
node scripts/validate.js --only=lint,format
node scripts/validate.js --log=logs/validate.log --quiet
node scripts/validate.js --timeout=240000
```

> **Note:** Local `validate.js` runs `pnpm audit --audit-level=high` and enforces a `5 MB` bundle check; CI runs stricter production checks (`pnpm audit --prod --audit-level=moderate` + `scripts/check-bundle-size.js` at `1,500 KB` total / `500 KB` per chunk).

---

## Testing & Coverage

Unit and component tests run with **Vitest** (`jsdom` environment) and **React Testing Library**. Configuration lives in [`vitest.config.js`](vitest.config.js).

### Coverage Thresholds (v8)

| Metric | Threshold |
| --- | --- |
| Branches | `75%` |
| Functions | `80%` |
| Lines | `80%` |
| Statements | `80%` |

### Current Test Suite (27 files)

| Domain | Test Files |
| --- | --- |
| **CFA** | `ModulePage.test.jsx`, `useLOSTabSection.test.js`, `useModulePage.test.js` |
| **Flashcards** | `FlashcardsPage.test.jsx`, `StudySetPage.test.jsx`, `cardSelection.test.js`, `flashcardStore.test.js`, `gradeOptions.test.js`, `parseCard.test.js`, `schedule.test.js`, `studySet.test.js` |
| **Study Guide** | `StudyGuidePage.test.jsx`, `studyGuideStore.test.js`, `studyPlan.test.js` |
| **Dashboard** | `GlobalSearchResults.test.jsx` |
| **UI & Providers** | `Accordion.test.jsx`, `ThemeProvider.test.jsx` |
| **Hooks & Lib** | `useStorageSync.test.js`, `useToday.test.js`, `createBatchLoader.test.js`, `safeStorage.test.js` |
| **Utils** | `calendarDay.test.js`, `tocHelpers.test.js`, `zoomPanHelpers.test.js`, `__tests__/searchUtils.test.js`, `searchUtils.test.js` |
| **Scripts** | `scripts/validate.test.js` |

---

## Performance Budgets

### Bundle Size Limits (`scripts/check-bundle-size.js`)

| Scope | Limit | Enforcement |
| --- | --- | --- |
| Single JS/CSS chunk | `500 KB` | Error (fails CI) |
| Total JS/CSS assets (`dist/assets`) | `1,500 KB` | Error (fails CI) |

### Lighthouse CI Thresholds (`lighthouserc.json`)

Runs **3 times** against the built `./dist` directory per CI run:

| Metric | Threshold | Level |
| --- | --- | --- |
| Performance | `≥ 0.80` | Error |
| Accessibility | `≥ 0.90` | Error |
| Best Practices | `≥ 0.90` | Error |
| SEO | `≥ 0.80` | Warn |
| Largest Contentful Paint (LCP) | `≤ 4,000 ms` | Error |
| Total Blocking Time (TBT) | `≤ 300 ms` | Error |
| Cumulative Layout Shift (CLS) | `≤ 0.10` | Error |
| First Contentful Paint (FCP) | `≤ 3,500 ms` | Warn |
| Time to Interactive (TTI) | `≤ 3,800 ms` | Warn |

---

## Security & Supply Chain

| Control | Implementation |
| --- | --- |
| **Secret Scanning** | `secretlint` (`@secretlint/secretlint-rule-preset-recommend`) in CI and `pnpm check:secrets` |
| **Production Dependency Audit** | `pnpm audit --prod --audit-level=moderate` (blocking gate in CI) |
| **Full Lockfile Vulnerability Scan** | `google/osv-scanner-action` (advisory, non-blocking for unreachable dev tooling) |
| **Static Analysis (SAST)** | GitHub CodeQL (`javascript-typescript`, `security-extended,security-and-quality`) on push/PR + weekly cron (`30 2 * * 0`) |
| **Dependency Hygiene** | Dependabot weekly grouped updates for `npm` and `github-actions` |
| **Supply-Chain Hardening** | All GitHub Actions pinned to full commit SHAs; least-privilege workflow `permissions: {}`; `persist-credentials: false` |
| **Build Provenance** | `actions/attest-build-provenance` run on push events for `dist/` (labeled SLSA Level 3 in workflow) |
| **No Bundled Data** | Vite `noDataImportPlugin()` blocks static JSON imports under `/data/` |
| **API Transport Layer** | Per-session HMAC-SHA256 request signing + optional AES-GCM encrypted response envelopes (`signedFetch.js`) |
| **Client Deterrents** | Canvas export blocker, `noarchive, nosnippet` meta tags, `useProtection.js`, `botDetection.js` (friction only, not a security boundary) |

---

## CI/CD Pipeline

Defined in [`.github/workflows/ci.yml`](.github/workflows/ci.yml). Triggers on `push` and `pull_request` to `prod-fe` and `dev-fe` (plus `workflow_dispatch`). In-progress PR runs auto-cancel when superseded.

```mermaid
flowchart TD
  SA["static-analysis<br/>secretlint · typecheck · format:check · lint · pnpm audit (--prod, moderate) · osv-scanner (advisory)"]
  Test["test<br/>vitest run --coverage · upload coverage-report (14d)"]
  Build["build<br/>check:env · vite build (placeholders) · check:bundle · attest-build-provenance (push) · upload dist-artifact (7d)"]
  LH["lighthouse<br/>download dist-artifact · lhci autorun (3 runs)"]
  Gate["ci-success (Gatekeeper)<br/>Fail-closed check across all 4 jobs"]

  SA --> Gate
  Test --> Gate
  Build --> LH
  Build --> Gate
  LH --> Gate
```

`CodeQL SAST` runs independently in [`.github/workflows/codeql.yml`](.github/workflows/codeql.yml).

---

## Branch Strategy & Release Workflow

Frontend and backend live on **orphan branches** in the same repository (`adityaxrawal/1lasthour`), with separate GitHub Rulesets so CI gates never deadlock across stacks. See [`.github/BRANCH_MANAGEMENT.md`](.github/BRANCH_MANAGEMENT.md) for the authoritative setup.

| Branch | Purpose | Ruleset Protections |
| --- | --- | --- |
| `prod-fe` | Production frontend (triggers Vercel deploy) | Protected — zero bypass actors, no direct/force pushes, PR + `CI Success (Gatekeeper)` required |
| `dev-fe` | Frontend integration / staging | Protected — zero bypass actors, no direct/force pushes, PR + `CI Success (Gatekeeper)` required |
| `feat/*`, `fix/*`, `docs/*` | Short-lived topic branches off `dev-fe` | Unprotected |
| `prod-be` / `dev-be` | Companion Cloudflare Workers API (orphan branches) | Protected by separate backend ruleset (`CI Pipeline Passed`) |

**Standard Merge Strategy**

1. Branch off `dev-fe`: `git checkout -b feat/your-change dev-fe`
2. Open a PR targeting `dev-fe`, wait for `CI Success (Gatekeeper)`, and resolve review threads.
3. Merge **feature → `dev-fe`** using **Squash and merge**.
4. Promote **`dev-fe → prod-fe`** using **Create a merge commit** (not squash) so Git advances the merge base and prevents false conflicts on future releases.

> **Governance note:** `required_approving_review_count` is currently `0` for the solo maintainer workflow (GitHub prevents self-approval). When onboarding additional reviewers, set it to `1` and enable `require_code_owner_review: true` (`/.github/` is owned by `@adityaxrawal`).

---

## Deployment

Production hosting runs on **Vercel** using [`vercel.json`](vercel.json):

```json
{
  "ignoreCommand": "if [ \"$VERCEL_GIT_COMMIT_REF\" = \"prod-fe\" ]; then exit 1; else exit 0; fi",
  "installCommand": "corepack enable pnpm && pnpm install --frozen-lockfile",
  "buildCommand": "pnpm run build",
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

- **Branch gating:** Vercel builds **only** on `prod-fe` (`exit 1` proceeds; all other branches return `exit 0` and skip deployment).
- **SPA routing:** All paths rewrite to `/index.html` for React Router deep links.
- **Environment separation:** GitHub Actions CI builds `dist/` with dummy placeholders (`__API_URL_PLACEHOLDER__`, `__ENV_PLACEHOLDER__`) purely for artifact validation, Lighthouse, and provenance attestation — production credentials are never baked into CI artifacts. Vercel runs its own `pnpm run build` using the production `VITE_*` variables configured in Vercel Project Settings, which Vite inlines at build time.
- **Versioning:** Production releases currently track `prod-fe` merge commits directly (`package.json` remains `0.0.0` with no SemVer git tags cut yet).

**Pre-Release Checklist (`dev-fe → prod-fe`)**

- [ ] `dev-fe` CI is green (`CI Success (Gatekeeper)` and `CodeQL SAST`).
- [ ] Companion backend changes on `prod-be` (if any) are deployed and compatible with the frontend contract.
- [ ] Vercel production env vars (`VITE_ENV=production`, `VITE_API_BASE_URL`) are verified.
- [ ] Release PR uses **Create a merge commit** (preserving merge base).
- [ ] Post-deploy smoke test on `https://1lasthour.vercel.app`: Landing → Dashboard search → Module LOS + KaTeX → Flashcards session → Study Guide persistence.

---

## Contributing (Internal)

1. Create a branch off `dev-fe`:

   ```bash
   git checkout -b feat/your-feature-name dev-fe
   ```

2. Follow the repository standards enforced by ESLint (`eslint.config.js`) and Prettier (`.prettierrc`):
   - Import from feature index barrels — do not reach into cross-feature deep paths (`no-restricted-imports`).
   - Use configured path aliases (`@/`, `@components/`, `@features/`, `@hooks/`, `@utils/`, `@config/`, `@store/`, `@types/`, `@styles/`).
   - Keep `import/order` alphabetical with blank lines between groups (`builtin`, `external`, `internal`, `parent`, `sibling`, `index`).
   - Set `displayName` on React components (`react/display-name: error`); avoid `console.log` (`no-console` warns on everything except `warn`/`error`).
   - Follow strict equality (`eqeqeq`), `prefer-const`, and `no-var`.
   - `react/prop-types` is disabled in ESLint, though `prop-types` is still used by convention in shared and flashcard/study-guide components.
   - Add/update Vitest tests for new logic and components (respect coverage thresholds).

3. Run local validation before pushing:

   ```bash
   pnpm validate:dry   # preview stages
   pnpm validate       # execute full local check suite
   ```

4. Open a PR against `dev-fe` using [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md). All required CI checks must pass before merging.

---

## Contact & Security Disclosure

- **General support, bugs & copyright inquiries:** `support@1lasthour.vercel.app`
- **Privacy & grievance notices:** `grievance@1lasthour.vercel.app` (per [`privacyData.jsx`](src/features/cfa/pages/PrivacyPolicyPage/data/privacyData.jsx))
- **Security vulnerabilities:** Please report privately to `support@1lasthour.vercel.app` or to the maintainer (`@adityaxrawal`) rather than opening a public issue or PR. Include reproduction steps and affected routes or endpoints.

---

## License & Trademark Notice

Private, proprietary project. All original content, code, and assets are protected by copyright law. Unauthorized reproduction, scraping, redistribution, or commercial use without written permission is prohibited.

CFA® and Chartered Financial Analyst® are registered trademarks of CFA Institute. **1lasthour** is an independent study platform and is not affiliated with, sponsored by, or endorsed by CFA Institute.

---

<p align="center">Built for CFA candidates. Free to use, zero sign-up required.</p>
