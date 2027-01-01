# Crochet 3D Studio — Project Plan

> **Living Document:** Updated at the end of every phase. Derived from `Project Brief.md` (product & v1 scope source of truth) and adapted from `PWA_PLAYBOOK.md` (phased execution, living docs, and changelog rules) for a strictly local-first v1 build.

---

## 1. Product Summary & v1 Scope

**Crochet 3D Studio** is a **$0/month, mobile-first, offline-capable Progressive Web App (PWA)** for writing standard row/round crochet shorthand (e.g., `R5: (3 sc, inc) x6`), validating stitch counts in real time, previewing pieces in a lightweight interactive 3D stitch-graph mesh, and tracking in-progress stitching on a phone.

### Non-Negotiable v1 Constraints
- **Budget & Hosting:** $0/month free tier only (static frontend deployed to Vercel or Cloudflare Pages).
- **Local-First (No Auth / No Backend in v1):** All user data is stored in **IndexedDB** via **Dexie.js**. Zero login screens, zero server dependencies.
- **Repository Boundary:** All persistence is isolated behind the `StorageRepository` interface (`src/db/repository.ts`) so a Spring Boot + PostgreSQL cloud-sync implementation can be swapped in for v2 without rewriting UI or domain engine code.
- **Storage Durability:** Request `navigator.storage.persist()` on startup and provide one-tap **JSON Export / Import backup** (protecting against iOS Safari's non-PWA storage eviction).
- **Mobile-First PWA:** Installable (`192x192` and `512x512` PNG icons, `standalone` manifest), offline-ready via `vite-plugin-pwa`, touch-friendly controls (`44–48px` targets), light/dark theme support.
- **Soft-Delete & Versioning:** All records carry `updatedAt`, `deletedAt`, and a monotonic `version` integer to support safe Trash/Restore UX in v1 and conflict resolution during JSON merge imports and v2 cloud sync.

### Approved Phase 1 Design Decisions
- **App Root:** Directly in `e:\crochet app\` (keeping `Project Brief.md` and `PWA_PLAYBOOK.md` intact).
- **Project-to-Pattern Relationship:** `1:N` (`patterns.projectId` indexed). Creating a project atomically creates 1 default pattern (`partName: 'Main'`) and 1 initial `progress` record, ready for multi-part amigurumi pieces later.
- **Soft-Delete UX:** Soft-deleted projects are hidden from the **Active** tab and viewable under a **Trash** tab with **Restore** and **Delete Forever** (with confirmation dialog).
- **JSON Import Conflict Handling:** **Merge by ID** inside a single read-write Dexie transaction across `projects`, `patterns`, and `progress`:
  - Absent locally → **insert**
  - Exists locally and incoming is newer (`incoming.version > existing.version` OR `incoming.version === existing.version && incoming.updatedAt > existing.updatedAt`) → **update**
  - Otherwise → **skip**
  - Displays a per-entity summary (`inserted` / `updated` / `skipped`).

---

## 2. Dexie (`IndexedDB`) v1 Schema

**Database Name:** `Crochet3DStudioDB` · **Schema Version:** `1`

All three object stores share the sync/audit metadata fields:
- `id` (`string`, UUID primary key)
- `createdAt` (`string`, ISO-8601 timestamp)
- `updatedAt` (`string`, ISO-8601 timestamp)
- `deletedAt` (`string | null`, ISO timestamp when soft-deleted, `null` when active)
- `version` (`number`, monotonic counter starting at `1`, incremented by `1` on every mutation)

| Store | Primary Key & Indexes | Domain Fields |
| :--- | :--- | :--- |
| **`projects`** | `id, name, updatedAt, deletedAt, version` | `name: string`, `description?: string`, `terminology: 'US' \| 'UK'`, `defaultColor: string` (hex) |
| **`patterns`** | `id, projectId, updatedAt, deletedAt, version` | `projectId: string`, `partName: string` (default `'Main'`), `sourceText: string`, `yarnPalette: Record<string, string>` |
| **`progress`** | `id, projectId, patternId, updatedAt, deletedAt, version` | `projectId: string`, `patternId: string`, `currentRowIndex: number` (default `0`), `currentStitchIndex: number` (default `0`), `completedRepeats: Record<string, boolean>`, `notes?: string` |

### Backup JSON Envelope (`schemaVersion: 1`)
```json
{
  "schemaVersion": 1,
  "app": "crochet-3d-studio",
  "exportedAt": "2027-01-01T00:00:00.000Z",
  "data": {
    "projects": [],
    "patterns": [],
    "progress": []
  }
}
```
Soft-deleted records are included in exports so Trash state and higher `version` tombstones are preserved across devices.

---

## 3. Phased Delivery Checklist

### Phase 1 — Foundation, Persistence & Project Management (Complete)
- [x] Create living docs (`PROJECT_PLAN.md`, `CONVENTIONS.md`)
- [x] Scaffold Vite + React + TypeScript + MUI + `vite-plugin-pwa` + `react-router-dom` + `dexie`
- [x] Generate valid placeholder PNG icons (`public/pwa-192x192.png`, `public/pwa-512x512.png`)
- [x] Implement Dexie v1 schema (`src/db/dexie.ts`) and `StorageRepository` boundary (`src/db/repository.ts`, `src/db/dexieRepository.ts`, `src/db/index.ts`)
- [x] Wire `navigator.storage.persist()` helper (`src/utils/storagePersistence.ts`) and surface persistence status in UI
- [x] Build `AppShell`, `BackupDialog` (JSON export & merge-by-ID import), light/dark theme toggle, and `ProjectsPage` (Active + Trash tabs, search, create, rename, soft-delete with undo, restore, permanent delete)
- [x] Add stub `StudioPage` route (`/studio/:projectId`) for Phase 2+
- [x] Verify `npm run build` passes with zero TypeScript/Vite errors and PWA artifacts exist in `dist/`

### Phase 2 — Pattern Parser, Validator & Mobile Editor UI (Complete)
- [x] Build `src/engine/parser.ts` (tokenizer + AST parser supporting US & UK terms, repeats, color changes)
- [x] Build `src/engine/validator.ts` (stitch-count & consumed-vs-produced checker)
- [x] Build split-pane mobile `StudioPage` layout (top 50–55% 3D viewport placeholder, bottom collapsible sheet)
- [x] Build `PatternEditor`, `StitchShortcutBar` (`R`, `sc`, `inc`, `dec`, `hdc`, `dc`, `tr`, `ch`, `sl st`, `mr`, `( ) x`), and `ValidationBanner`
- [x] Persist pattern edits through `storageRepository.savePattern()`

### Phase 3 — Stitch Graph & Lightweight 3D Preview (Complete)
- [x] Build `src/engine/graphBuilder.ts` (AST rows/rounds → connected `StitchNode` graph)
- [x] Build `src/engine/solver3d.ts` (spring-relaxation 3D coordinate solver)
- [x] Integrate `three` (with `InstancedMesh` for 60fps mobile rendering of 1,000+ stitches)
- [x] Build `CrochetScene`, `StitchInstances`, and touch-friendly `CameraControls`

### Phase 4 — Crochet Tracker Mode (Complete)
- [x] Build `CrochetModeBar`, `RepeatChecklist`, and `ProgressControls`
- [x] Highlight current row/stitch in the 3D scene and editor
- [x] Highlight active editor cursor row in green in the 3D viewer (complements red error highlight; subtle scale pop so it stays visible on dark yarn)
- [x] Autosave tracker state via `storageRepository.saveProgress()`

### Phase 5 — Polish & Free-Tier Deployment (Complete)
- [x] Replace static Templates dropdown with zero-AI Parametric Pattern Builder (base shapes + size/cuff/gusset/stripe sliders + optional tapestry pixel-grid motif painter compiling to guaranteed-valid US/UK shorthand)
- [x] Add optional non-AI browser-native voice dictation (Web Speech API `SpeechRecognition`) button on `StitchShortcutBar` with deterministic crochet phrase-to-shorthand mapping (gracefully hidden on unsupported browsers)
- [x] Replace placeholder PNG icons with final branded artwork
- [x] Offline, installability, and mobile Safari/Chrome QA pass
- [x] Configure deployment on Vercel or Cloudflare Pages ($0/month free tier)

---

## 4. Changelog

### Added
- Initial `PROJECT_PLAN.md` and `CONVENTIONS.md` (Phase 1 setup).
- Phase 1 app scaffold: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, and valid placeholder PNG icons (`public/pwa-192x192.png`, `public/pwa-512x512.png`).
- Dexie v1 database (`src/db/dexie.ts`), strict `StorageRepository` interface (`src/db/repository.ts`), `DexieStorageRepository` with atomic transactions and merge-by-ID JSON backup/import (`src/db/dexieRepository.ts`), and barrel export (`src/db/index.ts`).
- `navigator.storage.persist()` helper (`src/utils/storagePersistence.ts`).
- Light/dark MUI 9 craft theme (`src/theme.ts`, `src/context/ThemeModeContext.tsx`), `AppShell`, `BackupDialog`, `ProjectsPage` (Active/Trash tabs, search, create, rename, soft-delete with undo, restore, permanent delete), and stub `StudioPage` route (`/studio/:projectId`).
- Public GitHub repository created and pushed Phase 1: `https://github.com/prefonixs/crochet-3d-studio`.
- Phase 2 engine: pure TypeScript crochet shorthand AST parser (`src/engine/parser.ts`), real-time stitch-count validator (`src/engine/validator.ts`), types/barrel (`src/engine/types.ts`, `src/engine/index.ts`), and 7 Vitest unit tests (`src/engine/__tests__/engine.test.ts`).
- Phase 2 Studio UI: full-bleed studio layout in `AppShell`, split-pane mobile `StudioPage` with collapsible sheet and live 2D SVG round-profile silhouette preview (Phase 3 3D mesh slot), `PatternEditor` with line/stitch-count gutters, US/UK toggle, templates menu, yarn palette manager, debounced autosave via `storageRepository`, `ValidationBanner` with click-to-jump-to-line diagnostics, and `StitchShortcutBar` pinned with safe-area padding.
- Phase 3 3D engine: stitch-graph builder (`src/engine/graphBuilder.ts`), damped `Float32Array` spring-relaxation 3D solver with orthonormal stitch frames (`src/engine/solver3d.ts`), and 6 Vitest unit tests (`src/engine/__tests__/graphAndSolver.test.ts`).
- Phase 3 3D viewer: lazy-loaded vanilla Three.js `InstancedMesh` viewer (`src/components/viewer3d/StitchInstances.ts`, `CameraControls.tsx`, `CrochetScene.tsx`) with `Yarn` / `Both` / `Graph` modes, auto-rotate, reset camera, touch `OrbitControls`, `ResizeObserver`, and warm 3-point lighting wired into `StudioPage`.
- Deployment & bundling: `vercel.json` SPA rewrite for `/studio/:projectId` deep links and `manualChunks` (`three-vendor`, `mui-vendor`, `react-vendor`) in `vite.config.ts`.
- Skip (`sk`) & asymmetric thumb-gusset extrusion: added `sk`/`skip` stitch support (`parser.ts`, `graphBuilder.ts`, `StitchShortcutBar.tsx`) leaving true open thumbholes/eyelets for inline `ch N, sk M` bridges, upgraded `solver3d.ts` with parent-anchored asymmetric radial extrusion and Cartesian chain-bridge interpolation, added built-in **Fingerless Glove** (US/UK) templates in `PatternEditor.tsx`, and added unit tests in `engine.test.ts` and `graphAndSolver.test.ts`.
- Roadmap additions: added green active-cursor-row 3D highlight (Phase 4) and optional non-AI browser-native voice dictation via Web Speech API `SpeechRecognition` (Phase 5) to the phased checklist.
- Phase 4 roadmap updates: added zero-AI Parametric Pattern Builder (Phase 5) and optional Text-to-Pattern AI Assistant (v2 backlog).
- Phase 4 Crochet Tracker Mode: pure tracker step engine (`src/engine/trackerSteps.ts` + 4 Vitest unit tests in `src/engine/__tests__/trackerSteps.test.ts`), `CrochetModeBar`, `RepeatChecklist`, `ProgressControls`, green active-cursor-row & tracker-progress 3D highlighting (`StitchInstances.ts`, `CrochetScene.tsx`), active line gutter highlighting in `PatternEditor.tsx`, and debounced IndexedDB progress autosave wired in `StudioPage.tsx`.
- Phase 5 Polish & Builder: zero-AI Parametric Pattern Builder (`src/engine/patternBuilder.ts`, `PatternBuilderDialog.tsx`, 3 Vitest tests in `src/engine/__tests__/patternBuilder.test.ts`) with 6 base shapes (Sphere, Coaster, Cup, Beanie, Cone, Fingerless Glove) and interactive `13×13` tapestry pixel-grid painter (Symbiote Spider, Heart, Star, Lightning presets); optional non-AI Web Speech API voice dictation (`src/utils/voiceDictation.ts`, 4 Vitest tests in `src/utils/__tests__/voiceDictation.test.ts`) integrated into `StitchShortcutBar.tsx`; final branded PNG icons (`pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`); `InstallPrompt.tsx` (`beforeinstallprompt` + iOS Safari Add to Home Screen dialog); and offline-ready/update toast in `App.tsx`.
- Contextual UX Help: shared guide content (`src/content/featureGuides.ts`), reusable hover-tooltip + tap-dialog `FeatureHelpButton` wired onto 6 master features (Shorthand, Builder, Voice Dictation, Tracker, 3D Controls, Backups), and global `?` `QuickGuideButton` in `AppShell`.

### Altered
- Adapted `PWA_PLAYBOOK.md` full-stack blueprint to local-first v1 (removed Spring Boot/PostgreSQL/JWT/Cloudinary from v1 phases; deferred to v2 backlog).
- Pinned `vite@^6.4.6`, `@vitejs/plugin-react@^4.7.0`, and `vite-plugin-pwa@^1.3.0` for clean Node `v22.11.0` compatibility without Rolldown native binding issues.
- Fixed `src/engine/solver3d.ts` layout from parent-angle locking (which bunched symmetric templates and pinched the glove gusset) to a non-crossing circular layout with localized asymmetric center-shift and Cartesian chain-bridge interpolation; added symmetry and anti-pinch unit tests in `src/engine/__tests__/graphAndSolver.test.ts`.
- Revised `v2` cloud-backup architecture from a sleeping Spring Boot/Render backend + login to a no-login, backup-only PostgreSQL sync via Vercel Serverless Function + Neon Postgres (or Supabase Postgres + RLS) with scannable cross-device QR sync and optional zero-cloud URL-hash/QR transfer.

### Removed
- None.

---

## 5. v2 Backlog (Deferred Out of v1)
- **PostgreSQL Cloud Backup & Cross-Device QR Sync (No Login, $0/month, No Separate Backend Server):**
  - IndexedDB remains the instant, offline-first primary database; PostgreSQL serves strictly as a durable non-volatile backup & recovery store (protecting against browser storage eviction or corruption).
  - Implemented via a single lightweight **Vercel Serverless Function (`api/sync.ts`) + Neon Postgres** right inside this repo (~200ms–1s wake-up, avoiding 5-minute Render/Spring Boot cold starts) — or alternatively **Supabase Postgres + RLS** with zero API code.
  - **Zero-Login Anonymous Sync Key & QR Code:** Generates a random recovery code + scannable QR code (with optional client-side Web Crypto `AES-GCM` encryption). Scanning the QR code on another device pulls and merges the latest snapshot using our existing `version`, `updatedAt`, and `deletedAt` merge-by-ID rules.
  - **Optional Zero-Cloud Quick Transfer:** Compressed URL-hash / QR transfer for instant single-project sharing between devices without touching the database.
- **Optional Accounts & Auth (Low Priority):** Only needed later if multi-user community sharing is ever added.
- **Multi-Part Amigurumi Assembly:** UI for adding/renaming/reordering multiple `patterns` per project and positioning parts in 3D space.
- **Yarn Stash & Gauge Calculator:** Track dye lots, hook sizes, and stitch gauge to estimate finished dimensions and yardage.
- **PDF & Printable Chart Export:** Export clean stitch counts, diagrams, and written patterns as PDF.
- **Project Media Storage:** Progress photos backed by Cloudinary free tier.
- **Community Pattern Sharing:** Shareable read-only pattern links and import gallery.
- **Optional Text-to-Pattern AI Assistant:** Free-tier fast LLM (e.g., Gemini Flash-Lite via BYOK or free Vercel Serverless Function) paired with `validator.ts` auto-verification for open-ended prose-to-shorthand conversion.
