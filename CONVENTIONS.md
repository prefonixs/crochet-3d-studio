# Crochet 3D Studio — Conventions & Architecture Guide

> Companion to `PROJECT_PLAN.md`. Defines the exact tech stack, folder structure, naming conventions, persistence boundaries, and UI patterns for all contributors and AI agents.

---

## 1. Tech Stack (v1 Local-First PWA)

| Layer | Technology | Notes |
| :--- | :--- | :--- |
| **Framework** | React 19 + TypeScript + Vite 6 | Strict TypeScript (`strict: true`, `noEmit: true` check in build); Vite 6 pinned for Node 22.11.0 compatibility |
| **UI Library** | MUI (`@mui/material` 9, `@mui/icons-material` 9, Emotion) | Mobile-first, light/dark theme via `ThemeProvider`; use `sx` props instead of legacy direct system props |
| **PWA** | `vite-plugin-pwa` 1 (`autoUpdate`) | `192x192` & `512x512` PNG icons in `public/`, offline precaching |
| **Routing** | `react-router-dom` 7 | `/` → `ProjectsPage`, `/studio/:projectId` → `StudioPage` |
| **Local DB** | `dexie` 4 (IndexedDB) | Versioned schema, atomic `rw` transactions |
| **3D Engine** | `three` 0.188 (vanilla `InstancedMesh` + `OrbitControls`) | Lazy-loaded chunk (`three-vendor`), zero R3F overhead, 60fps mobile rendering |
| **Testing** | `vitest` 3 (`npm test`) | Pure TypeScript unit tests for parser, validator, graph builder, and 3D solver |

**Build & Verification:**
- `npm run dev` — start local Vite dev server
- `npm run build` — runs `tsc --noEmit && vite build` (must pass with zero errors at the end of every phase)
- `npm test` — runs `vitest run` for `src/engine/` unit tests
- `npm run preview` — preview production build locally

---

## 2. Folder Structure

```text
crochet app/
├── .gitignore
├── PROJECT_PLAN.md              # Living plan, schema, checklist, changelog, v2 backlog
├── CONVENTIONS.md               # This file
├── Project Brief.md             # Product & v1 scope source of truth (do not alter)
├── PWA_PLAYBOOK.md              # Reference playbook (do not alter)
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts               # VitePWA manifest + Workbox precaching + manualChunks
├── vercel.json                  # SPA rewrite for /studio/:projectId deep links
├── public/
│   ├── pwa-192x192.png          # Branded PNG icon (any)
│   ├── pwa-512x512.png          # Branded PNG icon (any)
│   └── pwa-maskable-512x512.png # Branded maskable PNG icon (safe-zone padded)
└── src/
    ├── vite-env.d.ts
    ├── main.tsx                 # App bootstrap + ThemeModeProvider + BrowserRouter
    ├── App.tsx                  # Route table, storage persistence init, shared BackupDialog
    ├── theme.ts                 # MUI light/dark craft theme factory
    ├── context/
    │   └── ThemeModeContext.tsx # Persists light/dark mode preference
    ├── db/
    │   ├── types.ts             # SyncableEntity, Project, Pattern, Progress, BackupPayload
    │   ├── dexie.ts             # CrochetStudioDB schema (PRIVATE to src/db/)
    │   ├── repository.ts        # StorageRepository interface
    │   ├── dexieRepository.ts   # Dexie implementation + merge-by-ID backup
    │   └── index.ts             # Public barrel exporting storageRepository & types
    ├── utils/
    │   ├── storagePersistence.ts # navigator.storage.persist() + estimate() helper
    │   └── voiceDictation.ts     # Optional non-AI Web Speech API crochet dictation
    ├── content/
    │   └── featureGuides.ts     # Shared step-by-step guides & examples
    ├── engine/                   # Pure TS: parser, validator, graphBuilder, solver3d, trackerSteps, patternBuilder
    ├── components/
    │   ├── common/              # AppShell, BackupDialog, InstallPrompt, FeatureHelpButton
    │   ├── editor/              # PatternEditor, PatternBuilderDialog, StitchShortcutBar, ValidationBanner
    │   ├── viewer3d/            # CrochetScene, StitchInstances, CameraControls
    │   └── tracker/             # CrochetModeBar, RepeatChecklist, ProgressControls
    └── pages/
        ├── ProjectsPage.tsx     # Active + Trash project list, CRUD, backup trigger
        └── StudioPage.tsx       # Stub in Phase 1; split-pane editor/3D/tracker in Phases 2–4
```

Planned for Phases 2–4:
- `src/engine/` (`parser.ts`, `validator.ts`, `graphBuilder.ts`, `solver3d.ts`)
- `src/components/editor/` (`PatternEditor`, `StitchShortcutBar`, `ValidationBanner`)
- `src/components/viewer3d/` (`CrochetScene`, `StitchInstances`, `CameraControls`)
- `src/components/tracker/` (`CrochetModeBar`, `RepeatChecklist`, `ProgressControls`)

---

## 3. Naming Conventions

- **React components, pages, interfaces, types:** `PascalCase` (e.g., `ProjectsPage.tsx`, `BackupDialog.tsx`, `StorageRepository`)
- **Utilities, hooks, context helpers, functions, variables:** `camelCase` (e.g., `storagePersistence.ts`, `requestPersistentStorage`)
- **Static assets in `public/`:** `kebab-case` (e.g., `pwa-192x192.png`, `pwa-512x512.png`)
- **Database fields:** `camelCase` matching TypeScript interfaces (`projectId`, `updatedAt`, `deletedAt`)
- **Type-only imports:** Always use `import type` for types/interfaces to stay clean under strict module settings.

---

## 4. Strict `StorageRepository` Boundary

**Rule:** Code outside `src/db/` (all pages, components, contexts, and future `src/engine/` modules) **MUST NOT** import `dexie` or `src/db/dexie.ts` directly.

- Always import `{ storageRepository }` and types from `../db` (i.e., `src/db/index.ts`).
- `src/db/dexie.ts` and `src/db/dexieRepository.ts` are internal implementation details.
- Every mutation inside `DexieStorageRepository` MUST:
  1. Run inside a `db.transaction('rw', [...])` when touching multiple stores or read-modify-writing records.
  2. Set `updatedAt = new Date().toISOString()`.
  3. Increment `version = existing.version + 1` (new records start at `version = 1` and `deletedAt = null`).
  4. Use soft-delete (`deletedAt = now`) for standard removal; permanent deletion is only for explicit "Delete Forever" actions from Trash.

---

## 5. JSON Backup & Merge-by-ID Rules

- **Export:** Includes all records from `projects`, `patterns`, and `progress`, *including soft-deleted records*, wrapped in a `BackupPayload` (`schemaVersion: 1`, `app: 'crochet-3d-studio'`).
- **Import:** Validates the payload envelope and required fields before mutating IndexedDB. Merges each store atomically by `id`:
  - Record missing locally → insert.
  - Record exists locally and incoming is strictly newer (`incoming.version > existing.version` OR `incoming.version === existing.version && incoming.updatedAt > existing.updatedAt`) → overwrite.
  - Otherwise → skip.

---

## 6. Mobile-First MUI Conventions

- **Touch targets:** Interactive buttons and icon buttons use at least `44px × 44px` hit areas on mobile.
- **Grid layouts:** Prefer CSS Grid via `Box sx={{ display: 'grid', gridTemplateColumns: ... }}` and `Stack` instead of legacy MUI Grid variants to avoid version drift.
- **Safe areas & viewport:** Keep `viewport-fit=cover` in `index.html` and respect bottom safe-area insets for floating action buttons and sheets.
- **Theming:** Support both light and dark modes via `ThemeModeContext` and `createAppTheme(mode)`.
- **Palette:** Warm terracotta primary (`#B85D43`) and sage secondary (`#4E7A66`), high-contrast text on warm paper/slate surfaces.
- **Icons:** Always provide `aria-label` or `Tooltip` for icon-only toolbar buttons.
