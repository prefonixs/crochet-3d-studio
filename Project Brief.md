# Project Brief: Crochet 3D Studio (Local-First Mobile PWA)

You are building **Crochet 3D Studio**, a **$0/month, mobile-first, offline-capable Progressive Web App (PWA)** inspired by `crochet3d.com`. Users can write standard row/round crochet shorthand (e.g. `R5: (3 sc, inc) x6`), validate stitch counts in real time, preview the piece in an interactive lightweight 3D mesh, and track their in-progress stitching on their phone.

---

## 1. Non-Negotiable Constraints & Architecture
- **Hosting & Budget:** $0/month free tier only. Deploy frontend directly to Vercel or Cloudflare Pages.
- **No Backend / No Login in v1:** Strictly **local-first** using **IndexedDB (Dexie.js)**. Wrap all persistence behind a clean `StorageRepository` interface so we can swap in Spring Boot + PostgreSQL cloud sync in v2 without rewriting UI or domain logic.
- **Storage Durability:** Call `navigator.storage.persist()` on load/install, and provide one-tap **JSON Export / Import backup** so projects are safe even against iOS Safari's 7-day non-PWA storage eviction rule.
- **Mobile-First UX:** Touch-friendly controls, split-pane layout (top 50–55% interactive 3D canvas, bottom collapsible sheet for editor/tracker), and a custom stitch shortcut bar (`R`, `sc`, `inc`, `dec`, `hdc`, `dc`, `tr`, `ch`, `sl st`, `mr`, `( ) x`) above the mobile keyboard.
- **Living Documentation (Create First Before Coding):**
  1. `PROJECT_PLAN.md`: Scope, Dexie schema, phased checklist, changelog (`Added` / `Altered` / `Removed`), and `v2` backlog.
  2. `CONVENTIONS.md`: Tech stack, folder structure, naming rules, and shared UI components.

---

## 2. Tech Stack
- **Core:** React 18+ + TypeScript + Vite
- **UI & Styling:** MUI (Material UI) — mobile-first, dark/light theme friendly
- **PWA:** `vite-plugin-pwa` with `192x192` and `512x512` PNG icons in `public/` (required for Android/Chrome Install App prompt) and full offline asset caching
- **Local DB:** `dexie` (IndexedDB wrapper) with versioned schema migrations
- **3D Rendering:** `three` + `@react-three/fiber` (or vanilla Three.js wrapper if bundle size is better) using `InstancedMesh` for 60fps mobile rendering of 1,000+ stitches
- **Routing & State:** `react-router-dom` + lightweight React context/Zustand store

---

## 3. Target Project Structure
```text
crochet-3d-pwa/
├── .gitignore
├── PROJECT_PLAN.md
├── CONVENTIONS.md
├── public/
│   ├── pwa-192x192.png
│   └── pwa-512x512.png
├── vite.config.ts              # VitePWA config + manifest
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── db/
    │   ├── dexie.ts            # IndexedDB schema & versioning
    │   └── repository.ts       # StorageRepository interface (Dexie impl now, API later)
    ├── engine/
    │   ├── parser.ts           # Tokenizer + AST parser (US & UK terms, repeats, colors)
    │   ├── validator.ts        # Stitch-count & consumed-vs-produced checker
    │   ├── graphBuilder.ts     # Converts AST rows/rounds into connected StitchNode graph
    │   └── solver3d.ts         # Lightweight spring-relaxation 3D coordinate solver
    ├── components/
    │   ├── common/             # AppShell, InstallPrompt, BackupDialog
    │   ├── viewer3d/           # CrochetScene, StitchInstances, CameraControls
    │   ├── editor/             # PatternEditor, StitchShortcutBar, ValidationBanner
    │   └── tracker/            # CrochetModeBar, RepeatChecklist, ProgressControls
    └── pages/
        ├── ProjectsPage.tsx    # Saved local projects + JSON import/export
        └── StudioPage.tsx      # Split-pane 3D + Editor / Crochet Tracker