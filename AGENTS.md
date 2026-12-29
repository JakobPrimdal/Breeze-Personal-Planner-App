# AGENTS.md

Guidance for agents working on this repository. Follow these rules for every change.

## Project overview

Breeze (repo/package name `planner-app`) is a local desktop planner built with Tauri 2, React 18, TypeScript, Vite, and SQLite (via `@tauri-apps/plugin-sql`). It has seven built-in pages — **Today**, **This Week**, **Calendar**, **Goals**, **Vision Board**, **Habit Tracking**, and **My Library** — plus user-created **Custom pages** built from reusable components.

### Commands

- `npm install` — install dependencies
- `npm run dev` — start the Vite frontend
- `npm run tauri dev` — run the desktop app in development (use this to verify UI changes)
- `npm run build` — type-check (`tsc`) and build the frontend; run this before committing
- `npm run tauri build` — build the app and macOS DMG
- `npm run tauri build -- --bundles dmg` — build only the DMG

Build artifacts are written under `src-tauri/target/release/bundle/` (`macos/Breeze.app` and `dmg/Breeze_<version>_<arch>.dmg`). There is currently no automated test suite; verify changes manually with `npm run tauri dev` and check with `npm run build`.

## Local-only rule (important)

This app must remain a fully **local** application when finished.

- Do **not** implement anything that calls external APIs, makes network requests, or depends on internet access, unless the user explicitly asks for it. The **only** approved exception is the ISBN lookup on My Library: `googleBooks.ts` uses the `@tauri-apps/plugin-http` Rust fetch for Google Books metadata and cover thumbnails, and `nearfine.ts` calls the free Near Fine API (`https://nearfine.com/api/v3/search?query=<isbn>&country=DK`) for average pricing; everything else must stay offline.
- The Google Books API key comes from `VITE_GOOGLE_BOOKS_API_KEY` in a gitignored `.env` file (see `.env.example`); Vite embeds it into the frontend bundle at build time so it ships inside the built app/DMG. Never commit `.env` or hardcode the key. HTTP access is scoped in `src-tauri/capabilities/default.json` to Google Books and Near Fine hosts only.
- Do not add analytics, telemetry, crash reporting, cloud sync, remote auth, CDN scripts/styles/fonts, or auto-update/network dependencies on your own.
- Fonts and assets must stay bundled locally (the project uses `@fontsource/*` packages).
- SQLite uses `Database.load("sqlite:<file>")`; relative paths are stored in the app's own local data folder for each user. Development (`npm run tauri dev`) uses `planner.db`, while installed/release builds use `breeze.db` so dev testing never touches real planner data. Local dev database copies live in the gitignored `.data/` folder (with root-level `planner.db*` files also ignored). Keep the database local and self-contained; do not add path assumptions or external storage.
- If a task seems to require any network or external service, **ask the user first** rather than guessing.

## Saving rule (important)

Everything must be saved automatically for the user by default. Nothing should be saved only because the user clicked something.

- Every user change — editing text, ticking a checkbox, adding or deleting items, reordering pages, changing settings, uploading an image, etc. — must be written to SQLite/localStorage automatically as it happens (a short debounce is fine for typing).
- Do not add Save/Apply buttons or require a click/confirmation to persist user data. Avoid unsaved-change states that could be lost by navigating away or closing the app.
- Reload from the source of truth after mutations so the UI matches what was saved (see the `run`/`load` pattern in the views).
- Confirmation dialogs are only for destructive actions; they must never be the step that saves ordinary edits.

## Live customer installs (important)

A live version of Breeze is installed on at least one customer's MacBook, and upgrades are delivered by giving them a new DMG installer.

- Every change must be backwards compatible with existing installs.
- Database changes must be non-destructive: only add tables, columns, and indexes with idempotent statements (`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN`). Never drop, rename, truncate, or overwrite existing tables, columns, or rows, and never replace or reset the database file in a way that could lose customer data.
- Database migrations must preserve all existing customer data when upgrading from any older schema version.
- Keep the production app identifier and production database filename (`breeze.db`) stable so a new DMG upgrades the existing install and keeps using the customer's existing database.

## Versioning (important)

Breeze uses semantic versioning (`MAJOR.MINOR.PATCH`).

- Bump **MINOR** (`1.0.0 → 1.1.0`) whenever a new user-facing feature is added — a new page, widget, component type, capability, etc.
- Bump **PATCH** (`1.1.0 → 1.1.1`) for bug fixes, copy/style tweaks, performance improvements, and other changes that do not add a feature.
- Bump **MAJOR** (`1.x.x → 2.0.0`) only for major milestones, redesigns, or incompatible changes.
- Do not bump for docs-only, internal refactors, or test changes with no user-visible effect.
- Bump once per feature branch before committing/merging, not on every commit.
- Always update all version files together: `package.json`, `src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml`, plus the matching lockfile entries in `package-lock.json` and `src-tauri/Cargo.lock`.
- The sidebar version is read at runtime via Tauri's `getVersion()`; never hardcode the app version in React.

## Git workflow (important)

Before starting work on a new feature:

1. Check out `main` and pull the latest changes (`git checkout main && git pull`).
2. Create a new feature branch for the work (e.g. `feature/<name>`).
3. Make all changes on that feature branch and open a pull request to merge it into `main`.

`main` is protected: direct pushes are not allowed (not even force pushes), and all additions must go through a pull request approved/merged into `main`.

- Before pushing to a branch that has a pull request, check whether the PR is still open first (e.g. `gh pr view <number>` or `gh pr status`). If it has already been merged or closed, do not push to that branch; pull the latest `main` and create a new feature branch and PR instead.

## Architecture (follow this)

### Structure

```
src/
  App.tsx                 Page navigation (built-in + custom pages), theme/shelf state, sidebar layout
  main.tsx                React entry point and bundled fonts
  styles.css              All shared styling (semantic CSS variables + theme palettes)
  shared/
    db.ts                 Single SQLite connection + schema creation
    dates.ts              Local-date helpers (key, monday, addDays, short, ...)
    types.ts              Shared domain types (Item)
    theme.ts              Color scheme list, stored-theme load/save, applyTheme
    nickname.ts           User nickname (localStorage) and default display fallback
    navOrder.ts           Built-in sidebar page order (localStorage), load/save helpers
    SettingsMenu.tsx      Bottom-left sidebar settings popover (color scheme + shelf style)
    NavIcon.tsx           Inline SVG icons for sidebar pages
  features/
    today/                TodayView, HabitsCard, habits (habitData.ts), streakData.ts, Donut
    week/                 WeekView, DayCard, items data (weekData.ts)
    calendar/             CalendarView
    goals/                GoalsView, goals data (goalsData.ts)
    visionBoard/          VisionBoardView, visionBoardData.ts (picture + notes, single row)
    habits/               HabitTrackerView (day/week/month/year habit completion overview)
    library/              LibraryView, BookForm, BookCover, LibraryCat, booksData.ts, shelfStyle.ts, bookSort.ts,
                          libraryValue.ts, googleBooks.ts, nearfine.ts, image.ts
    custom/               Custom pages: customPagesData.ts, components.ts, CustomComponent.tsx,
                          CustomPageForm.tsx, CustomPageView.tsx
  assets/                 Animations for the cat
src-tauri/
  src/main.rs             Tauri entry point and SQL plugin registration
  tauri.conf.json         App identity, window settings, bundle targets, icons
  capabilities/           Tauri permissions
  icons/                  App icons
assets/                   Source app icon artwork
scripts/                  Helper scripts (make-icon.py builds the macOS icon)
.data/                    Local dev database copies (gitignored)
```

### Data layer rules

- SQLite is the single source of truth. All pages must read and write the same tables and shared data modules so data stays consistent across pages.
- The schema is defined in `src/shared/db.ts`: `items`, `habits`, `habitLog`, `goals`, `books`, `usageStreak`, `visionBoard`, `customPages`, and `customPageComponents`. Do not create page-specific copies of this data or duplicate database connections; always use `getDb()`.
- Keep schema changes in `src/shared/db.ts` with idempotent `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS` statements. Preserve compatibility with existing local databases; add tables/columns non-destructively.
- Put item queries/mutations in `src/features/week/weekData.ts`, habit queries/mutations in `src/features/today/habitData.ts`, usage-streak queries/mutations in `src/features/today/streakData.ts`, goal queries/mutations in `src/features/goals/goalsData.ts`, vision board queries/mutations in `src/features/visionBoard/visionBoardData.ts`, book queries/mutations in `src/features/library/booksData.ts`, and custom-page queries/mutations in `src/features/custom/customPagesData.ts` (or import/re-export from them). Add new shared queries there rather than writing ad-hoc SQL inside views.
- When inserting a row and needing its new ID, use `result.lastInsertId` from `db.execute()`. Do **not** use `SELECT last_insert_rowid()` — it can execute on a different pooled SQLite connection and return the wrong ID.
- Custom pages are stored in SQLite. Page and component ordering use the `position` columns. New predefined components must be registered in `src/features/custom/components.ts` (typed by `CustomComponentId` — avoid untyped raw component strings) **and** implemented in `CustomComponent.tsx`. Custom page widgets should reuse existing feature components/data modules (e.g. `DayCard`, `Donut`, `BookCover`, `HabitsCard`) and reload from SQLite after mutations.
- Sidebar page ordering: built-in pages are draggable and persisted in `localStorage` under `planner-nav-order` via `src/shared/navOrder.ts`; custom pages are draggable and persisted in `customPages.position` through `reorderCustomPages(ids)` in `customPagesData.ts`, then reloaded from SQLite. Drag-and-drop is restricted to each page's own section — built-in pages stay above the “My pages” label and custom pages stay below it.
- Goals have a `scope` (`day`, `month`, or `year`) and a matching local `period` key: `key(date)` (`yyyy-mm-dd`), `monthKey(date)` (`yyyy-mm`), or `yearKey(date)` (`yyyy`). Use the helpers in `src/shared/dates.ts` so goals bucket correctly by local day, month, and year.
- Books store their cover image as a resized local data URL in `books.cover` (no filesystem/network storage) so the SQLite file stays self-contained. ISBN-looked-up covers are downloaded and resized through the same `shrinkImage` helper. `books.finished` is a local `yyyy-mm-dd` key; parse it with `fromKey()` rather than UTC date parsing. `books.series` is an optional string (`''` means no series); `books.isbn` stores the looked-up ISBN (`''` by default); `books.price` is the nullable average item price from Near Fine and `books.currency` its currency code (`''` when no price; Near Fine is queried with `country=DK`, so prices are DKK). `books.description` holds the Google Books description (`''` by default), shown separately in book details; `books.notes` always stays the user's own notes. The average is computed in `nearfine.ts` across all returned offers using `buyer_price ?? price` (shipping excluded), ignoring zero prices when any non-zero price exists, and saving 0 only when every returned price is 0; no offers means no price. Existing databases are migrated in `db.ts` by adding missing columns.
- Library estimated value and book count: `libraryValue.ts` sums saved prices per currency (no exchange-rate conversion) and formats them with `Intl.NumberFormat`. Their visibility is stored independently in `localStorage` under `planner-library-show-value` and `planner-library-show-count`; both Settings checkboxes are only rendered while on My Library alongside the shelf style picker.
- The usage streak stores only the total number of days used and the last counted local date in the singleton `usageStreak` row (`id = 1`). `App.tsx` records today when the app opens and on any pointer, key, or scroll interaction on any page; `recordUsageDay(date)` increments at most once per local calendar day. Do not add a per-day history view — Today only shows the total count.
- The vision board stores one picture and its notes in the singleton `visionBoard` row (`id = 1`). The picture is resized and stored as a local data URL in `visionBoard.image` (nullable); `visionBoard.notes` holds the text shown underneath it. Save both fields together so unsaved notes are preserved when the picture changes.
- Library shelf layout is derived from `getLibraryShelves()` in `src/features/library/bookSort.ts`, so shelves are automatically added/removed when sorting changes. Default sort is newest added (`id DESC`), finished sort is earliest finished first, and series sort groups one series per shelf A–Z with books ordered by earliest finished date first; books without a series each get their own shelf. Long series wrap onto additional shelf rows.
- After a mutation, reload from the database (see the `run`/`load` pattern in the views). Do not keep page-local state that can drift from other pages.
- `items.week` is the Monday of the item's week (`yyyy-mm-dd`). For a dated item, `week` must always be `key(monday(date))`. `date = null` means an undated weekly priority. `isDone` and `isPriority` are SQLite integers (`0`/`1`), not booleans.
- `addItem(title, week, date, isPriority)` accepts an explicit optional priority flag. `DayCard` shows a priority toggle next to the add input on all todo pages; the undated weekly Priorities card passes `forcePriority` so new items are always priorities and cannot become orphaned.
- `habitLog` stores one row per completed habit per local date. `habits.createdOn` is the local date the habit was created and `habits.stoppedOn` is the local date tracking stopped (exclusive; `NULL` while active). `getHabits(date)` only returns habits active on that date (`createdOn <= date` and `stoppedOn` null or after `date`), and Habit Tracking hides cells for dates outside a habit's lifetime. Stopping a habit from Today keeps its history; deleting it removes its `habitLog` rows too. `habitData.ts` exposes per-day status (`getHabits`), all habits (`getAllHabits`), and range log entries (`getHabitLogs`) used by Habit Tracking; never derive history from page-local state. Habit Tracking cells toggle logs through `setHabitDone` for dates up to today (future and out-of-lifetime cells are read-only; the Year view is a read-only monthly summary).

### Date rules

- Use local dates through `src/shared/dates.ts`. **Never** use `toISOString()` for date keys — it shifts the day in timezones like Denmark.
- Parse/construct dates with local constructors (`new Date(y, m, d)`, `addDays`) rather than `new Date("yyyy-mm-dd")`, which is UTC.

### UI rules

- Reuse existing components (e.g. `DayCard`, `Donut`, `BookCover`, `HabitsCard`) and the existing visual language: Fraunces headings, DM Sans body, Allura script accents, and the CSS variables in `styles.css`. Prefer reusing existing components/data modules before adding new ones.
- Today's day stepper moves the selected local day one day at a time (no date picker), with an optional jump back to today when viewing another day; the date line, week strip, to-do donut/list, and HabitsCard/donut all follow the selected day.
- Period jump buttons: hide the jump-to-current pill (`Today`, `This week`, `This month`, `This year`) whenever the view is already on the current day/week/month/year. Only show it while browsing another period (already enforced in Today, Calendar, Goals, Habit Tracking, Meals, and Stats). Apply the same rule to any new paged view.
- Keep styles in `src/styles.css` consistent with the existing classes; there is no CSS framework or UI library.
- Never hardcode colors in components or new CSS rules. Use the semantic CSS variables (`--blush`, `--paper`, `--pink`, `--plum`, `--gold`, `--brand`, `--ink`, `--muted`, `--surface-2`, `--line`, `--shelf-*`, `--wood-*`, `--wood-dark-*`, shadows, etc.) so every color scheme works everywhere.
- Color schemes are applied via `document.documentElement.dataset.theme = id`. Base themes live in `themes` and seasonal themes in `seasonalThemes` in `src/shared/theme.ts` (both are validated when loading `planner-color-scheme`); the settings menu lists seasonal themes under their own **Seasonal schemes** section. To add a theme, add it to `src/shared/theme.ts` and add a matching `html[data-theme="<id>"]` variable block in `src/styles.css` defining the full variable set (including the shelf and wood variables). The seasonal themes (Christmas lights, Fall leaves, Spring blossoms, and Summer suns) reveal the decorative `.season-decor` string in the sidebar (hidden in all other themes); keep their colors in theme variables. The user's chosen scheme is persisted locally in `localStorage` under `planner-color-scheme` (it is a UI preference, not planner data).
- Library shelf styles live in `src/features/library/shelfStyle.ts`; new options need matching styles in `styles.css`. The selected style is persisted in `localStorage` under `planner-library-shelf-style` and the picker is shown in `SettingsMenu` only while on the My Library page.
- Page-specific settings rule: any setting that only affects a specific page (for example shelf style, estimated library value, or book count for My Library) must only appear in the Settings menu while the user is on that page, and be hidden on every other page so the menu never shows more than needed. Keep global settings such as color schemes and the nickname visible everywhere. Wire page-specific settings from `App.tsx` through conditional props on `SettingsMenu` (e.g. `showShelfStyle`, `showLibraryOptions`) gated by `page === "<Page name>"`.
- Nickname: `src/shared/nickname.ts` stores the name Breeze calls the user in `localStorage` under `planner-nickname` (default `friend`; blank input falls back to `friend` via `displayNickname`). The Settings menu always shows the **Your name** input directly beneath the color scheme sections and saves on every keystroke; use the nickname wherever the app inserts the user's name (currently the Today greeting, passed down from `App.tsx`).
- Library sort options live in `src/features/library/bookSort.ts`; the selected sort is persisted in `localStorage` under `planner-library-book-sort` and chosen from the dropdown in the My Library header.
- TypeScript is strict. Use the shared `Item` type and keep component props typed.

### General

- Make focused changes that match the surrounding code style and naming.
- Do not commit generated/ignored files (see `.gitignore`), local databases, or editor/OS files.
- Do not add dependencies unless needed; if uncertain, ask.
- If adding a Tauri plugin, update `src-tauri/Cargo.toml`, `src-tauri/src/main.rs`, the permissions in `src-tauri/capabilities/`, and `package.json` as needed.
- `README.md` is for humans using/building the app; `AGENTS.md` is the contributor/agent rulebook.
- README rule: whenever you make a change, check whether your work changes — or should change — anything documented in `README.md` (user-facing features, commands, build steps, network/privacy behavior, architecture, preferences, etc.). If so, do **not** edit `README.md` on your own: ask the user first, show them what you propose to change, and only update `README.md` after they approve.
- Keep `main` buildable; always work through a feature branch and pull request (see Git workflow above).

## Logical commits

Commit work in small, logical commits rather than one large commit.

- Group changes by concern: for example, data-layer/query changes first, then the feature UI + styles, then navigation/wiring. Each commit should make sense on its own and leave the project building.
- Use clear, imperative commit messages (e.g. "Add calendar range queries for items and habits").
- Do not mix unrelated changes or refactors into the same commit. Keep formatting-only, config, and feature changes separate.
- Never commit secrets, `.env` files, local database files, build output, or generated/IDE/OS files.
- Verify with `npm run build` before committing. Leave the working tree clean after committing.
