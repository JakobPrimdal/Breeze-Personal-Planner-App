# Breeze

Breeze is a private, local-first personal planner for macOS. It brings your daily to-dos, weekly priorities, calendar, habits, goals, and reading library together in one calm desktop app — with everything stored on your own computer and no accounts, cloud sync, telemetry, or internet connection required.

> **Private to you.** Breeze is designed to work completely offline.

## Features

- **Today** — a friendly daily overview with a greeting, week strip, progress donut, today's to-dos, and a habits checklist.
- **This Week** — weekly priorities plus a day-by-day planner for the current week, with to-dos, priorities, and quick add.
- **Calendar** — a month calendar with to-dos shown on each day and a detail panel for the selected day's to-dos and habits.
- **Goals** — goals sorted by day, month, or year, with progress tracking and easy period navigation.
- **My Library** — a personal reading shelf for finished books with covers, authors, ratings, genres, page counts, notes, and finished dates. Choose between three shelf styles: **Bookshelf**, **Bookcase**, and **Dark bookcase**.
- **Custom pages** — create your own pages from reusable components:
  - Today's to-dos
  - Habits
  - Progress donut
  - Daily goals
  - Library shelf
- **Color schemes** — seven themes (Rose, Ocean, Forest, Lavender, Sunset, Buttercup, and Midnight), applied across the whole app.
- **Local persistence** — planner data is saved in a local SQLite database, so it survives restarts and works offline.

## Built with OpenCode and free AI models

Breeze was developed with the help of [OpenCode](https://opencode.ai) and free AI models. The project is a practical example of building a polished, local-first desktop application through human–AI collaboration.

## Tech stack

- **Desktop shell:** [Tauri 2](https://tauri.app/) (Rust)
- **Frontend:** React 18 + TypeScript
- **Build tool:** Vite 6
- **Database:** SQLite via `@tauri-apps/plugin-sql`
- **Fonts:** Fraunces, DM Sans, and Allura, bundled locally through `@fontsource/*` packages

## Architecture

Breeze is a single-window Tauri desktop app. The React frontend renders all pages and talks to SQLite through Tauri's SQL plugin; the Rust side is intentionally small and only registers the SQL plugin.

```text
.
├── src/
│   ├── App.tsx                 # Sidebar navigation, page switching, theme & custom-page state
│   ├── main.tsx                # React entry point and bundled font imports
│   ├── styles.css              # All shared styling, theme palettes, and semantic CSS variables
│   ├── shared/
│   │   ├── db.ts               # Single SQLite connection and schema creation
│   │   ├── dates.ts            # Local-date helpers (day/week/month/year keys)
│   │   ├── types.ts            # Shared domain types
│   │   ├── theme.ts            # Color scheme list and persistence
│   │   ├── SettingsMenu.tsx    # Sidebar settings popover
│   │   └── NavIcon.tsx         # Inline SVG navigation icons
│   ├── features/
│   │   ├── today/              # TodayView, HabitsCard, habitData, Donut
│   │   ├── week/               # WeekView, DayCard, weekData
│   │   ├── calendar/           # CalendarView
│   │   ├── goals/              # GoalsView, goalsData
│   │   ├── library/            # LibraryView, BookForm, BookCover, LibraryCat, booksData, shelfStyle
│   │   └── custom/             # Custom page builder, data queries, and widget renderers
│   └── assets/                 # Cat animation assets
├── src-tauri/
│   ├── src/main.rs             # Tauri entry point and SQL plugin registration
│   ├── tauri.conf.json         # App identity, window settings, bundle targets, icons
│   ├── capabilities/           # Tauri permissions
│   └── icons/                  # App icons
├── AGENTS.md                   # Repository conventions for coding agents
└── package.json
```

### Data layer

- SQLite is the single source of truth for planner data.
- The schema in `src/shared/db.ts` defines `items`, `habits`, `habitLog`, `goals`, `books`, `customPages`, and `customPageComponents`.
- Each feature owns its queries and mutations in a dedicated data module (`weekData.ts`, `habitData.ts`, `goalsData.ts`, `booksData.ts`, `customPagesData.ts`).
- Components reload data from the database after mutations instead of keeping long-lived local copies that could drift between pages.
- Dates are handled with local-date helpers in `src/shared/dates.ts` rather than UTC conversions, so day boundaries stay correct in local time zones.
- Book cover images are resized and stored as local data URLs inside SQLite, keeping the database self-contained.
- UI preferences (selected color scheme and shelf style) are stored in `localStorage`; planner content stays in SQLite.

### UI and styling

- All styling lives in `src/styles.css`, using semantic CSS variables rather than hardcoded colors.
- Themes are applied through `document.documentElement.dataset.theme`, with a matching variable palette for each theme.
- Fonts and visual assets are bundled locally — the app makes no external network requests.

## Getting started

### Prerequisites

- **macOS** (Breeze is currently configured for macOS)
- **Node.js** 18+ and npm
- **Rust** and Cargo
- **Xcode Command Line Tools**

Install the Tauri prerequisites for macOS from the [Tauri setup guide](https://tauri.app/start/prerequisites/) if you don't have them yet.

### Install dependencies

```bash
npm install
```

### Run in development

Start the desktop app with hot reload:

```bash
npm run tauri dev
```

Or run only the Vite frontend in a browser:

```bash
npm run dev
```

### Type-check and build the frontend

```bash
npm run build
```

This runs `tsc` and builds the production frontend into `dist/`.

## Building a macOS DMG installer

Tauri can package Breeze as both a `.app` bundle and a `.dmg` disk image. The DMG is already enabled in `src-tauri/tauri.conf.json`.

### Build the app and DMG

```bash
npm run tauri build
```

When it finishes, the artifacts are in:

```text
src-tauri/target/release/bundle/macos/Breeze.app
src-tauri/target/release/bundle/dmg/Breeze_<version>_<arch>.dmg
```

To build only the DMG bundle:

```bash
npm run tauri build -- --bundles dmg
```

### Install from the DMG

1. Double-click the generated `Breeze_<version>_<arch>.dmg` file.
2. Drag **Breeze** into the **Applications** folder.
3. Open Breeze from Applications.

### A note about macOS Gatekeeper

Local builds are ad-hoc signed (`"signingIdentity": "-"` in `src-tauri/tauri.conf.json`) and are not notarized with an Apple Developer ID. On the first launch, macOS may warn that Breeze cannot be verified. You can open it from **System Settings → Privacy & Security → Open Anyway**, or right-click the app and choose **Open**.

If you plan to distribute the DMG publicly, sign and notarize it with an Apple Developer ID.

## Project status

Breeze is an early personal project (version 0.1.0). The focus is a small, polished, offline planner rather than a cloud service.

## Contributing

Repository conventions and architecture rules for contributors and coding agents are documented in [`AGENTS.md`](./AGENTS.md). In short:

- Keep the app fully local — do not add network requests, analytics, CDNs, or cloud dependencies.
- Use the shared database and feature data modules for all planner data.
- Use the date helpers in `src/shared/dates.ts`.
- Use semantic CSS variables from `src/styles.css` so every theme and shelf style keeps working.
- Run `npm run build` before committing.

## Acknowledgements

- Built with [OpenCode](https://opencode.ai) and free AI models
- Powered by [Tauri](https://tauri.app/), [React](https://react.dev/), [Vite](https://vite.dev/), and [SQLite](https://www.sqlite.org/)
- Fonts: Fraunces, DM Sans, and Allura via Fontsource

## License

No license has been specified for this project yet.
