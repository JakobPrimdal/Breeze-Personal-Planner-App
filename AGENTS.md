# AGENTS.md

Guidance for agents working on this repository. Follow these rules for every change.

## Project overview

Planner-app is a local desktop planner built with Tauri 2, React 18, TypeScript, Vite, and SQLite (via `@tauri-apps/plugin-sql`). It currently has five pages: **Today**, **This Week**, **Calendar**, **Goals**, and **My Library**.

### Commands

- `npm run dev` — start the Vite frontend
- `npm run tauri dev` — run the desktop app in development
- `npm run build` — type-check (`tsc`) and build the frontend; run this before committing

## Local-only rule (important)

This app must remain a fully **local** application when finished.

- Do **not** implement anything that calls external APIs, makes network requests, or depends on internet access, unless the user explicitly asks for it.
- Do not add analytics, telemetry, crash reporting, cloud sync, remote auth, CDN scripts/styles/fonts, or auto-update/network dependencies on your own.
- Fonts and assets must stay bundled locally (the project uses `@fontsource/*` packages). SQLite data stays in the local `planner.db` file in the project root (path injected in `vite.config.ts` as `__PLANNER_DB_PATH__`; the file and its `-wal`/`-shm` sidecars are gitignored).
- If a task seems to require any network or external service, **ask the user first** rather than guessing.

## Architecture (follow this)

### Structure

```
src/
  App.tsx                 Page navigation, theme state, sidebar layout
  main.tsx                React entry point and bundled fonts
  styles.css              All shared styling (semantic CSS variables + theme palettes)
  shared/
    db.ts                 Single SQLite connection + schema creation
    dates.ts              Local-date helpers (key, monday, addDays, short, ...)
    types.ts              Shared domain types (Item)
    theme.ts              Color scheme list, stored-theme load/save, applyTheme
    SettingsMenu.tsx      Bottom-left sidebar settings popover (color scheme picker)
    NavIcon.tsx           Inline SVG icons for sidebar pages
  features/
    today/                TodayView, habits (habitData.ts), Donut
    week/                 WeekView, DayCard, items data (weekData.ts)
    calendar/             CalendarView
    goals/                GoalsView, goals data (goalsData.ts)
    library/              LibraryView, BookForm, BookCover, CatSit, books data (booksData.ts)
  assets/                 Animations for the cat
```

### Data layer rules

- SQLite is the single source of truth. All pages must read and write the same tables and shared data modules so data stays consistent across pages.
- The schema is defined in `src/shared/db.ts`: `items`, `habits`, `habitLog`, `goals`, `books`. Do not create page-specific copies of this data or duplicate database connections; always use `getDb()`.
- Put item queries/mutations in `src/features/week/weekData.ts`, habit queries/mutations in `src/features/today/habitData.ts`, goal queries/mutations in `src/features/goals/goalsData.ts`, and book queries/mutations in `src/features/library/booksData.ts` (or import/re-export from them). Add new shared queries there rather than writing ad-hoc SQL inside views.
- Goals have a `scope` (`day`, `month`, or `year`) and a matching local `period` key: `key(date)` (`yyyy-mm-dd`), `monthKey(date)` (`yyyy-mm`), or `yearKey(date)` (`yyyy`). Use the helpers in `src/shared/dates.ts` so goals bucket correctly by local day, month, and year.
- Books store their cover image as a resized local data URL in `books.cover` (no filesystem/network storage) so the SQLite file stays self-contained. `books.finished` is a local `yyyy-mm-dd` key; parse it with `fromKey()` rather than UTC date parsing. The library shelves are dynamically chunked from `getBooks()` so any number of books keeps adding shelves.
- After a mutation, reload from the database (see `run`/`load` pattern in the views). Do not keep page-local state that can drift from other pages.
- `items.week` is the Monday of the item's week (`yyyy-mm-dd`). For a dated item, `week` must always be `key(monday(date))`. `date = null` means an undated weekly priority. `isDone` and `isPriority` are SQLite integers (`0`/`1`), not booleans.
- `habitLog` stores one row per completed habit per local date.

### Date rules

- Use local dates through `src/shared/dates.ts`. **Never** use `toISOString()` for date keys — it shifts the day in timezones like Denmark.
- Parse/construct dates with local constructors (`new Date(y, m, d)`, `addDays`) rather than `new Date("yyyy-mm-dd")`, which is UTC.

### UI rules

- Reuse existing components (e.g. `DayCard`) and the existing visual language: Fraunces headings, DM Sans body, Allura script accents, and the CSS variables in `styles.css`.
- Keep styles in `src/styles.css` consistent with the existing classes; there is no CSS framework or UI library.
- Never hardcode colors in components or new CSS rules. Use the semantic CSS variables (`--blush`, `--paper`, `--pink`, `--plum`, `--gold`, `--brand`, `--ink`, `--muted`, `--surface-2`, `--line`, `--shelf-*`, `--wood-*`, shadows, etc.) so every color scheme works everywhere.
- Color schemes are applied via `document.documentElement.dataset.theme = id`. To add a theme, add it to `src/shared/theme.ts` and add a matching `html[data-theme="<id>"]` variable block in `src/styles.css` defining the full variable set. The user's chosen scheme is persisted locally in `localStorage` under `planner-color-scheme` (it is a UI preference, not planner data).
- TypeScript is strict. Use the shared `Item` type and keep component props typed.

### General

- Make focused changes that match the surrounding code style and naming.
- Do not commit generated/ignored files (see `.gitignore`), local databases, or editor/OS files.
- Do not add dependencies unless needed; if uncertain, ask.

## Logical commits

Commit work in small, logical commits rather than one large commit.

- Group changes by concern: for example, data-layer/query changes first, then the feature UI + styles, then navigation/wiring. Each commit should make sense on its own and leave the project building.
- Use clear, imperative commit messages (e.g. "Add calendar range queries for items and habits").
- Do not mix unrelated changes or refactors into the same commit. Keep formatting-only, config, and feature changes separate.
- Never commit secrets, `.env` files, local database files, build output, or generated/IDE/OS files.
- Verify with `npm run build` before committing. Leave the working tree clean after committing.
