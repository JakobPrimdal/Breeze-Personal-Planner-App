# Breeze

Breeze is a private, local-first personal planner for macOS. It brings your daily to-dos, weekly priorities, calendar, habits, habit tracking, goals, vision board, and reading library together in one calm desktop app — with all your planner data stored on your own computer: no accounts, cloud sync, or telemetry. Breeze is **not fully offline**: the **My Library** page contacts the Google Books and Near Fine APIs when you look up a book by ISBN; every other page works without an internet connection.

> **Private to you.** Your planner data stays on your computer. The only network requests are the optional ISBN lookups you trigger from My Library (see *Privacy and network use* below).

> **Autosave is vital to the Breeze experience.** Every change you make is saved automatically as you go — there is no Save button, and nothing is only saved when you click something. You can close the app at any time without losing your work.

## Project status

Breeze is an early personal project (version TBD). The focus is a small, polished, offline (ADHD-friendly) planner rather than a cloud service.

## Features

- **Today** — a friendly daily overview with a greeting that uses the nickname from Settings (default "friend"), week strip, progress donuts for to-dos and habits, day streak counter, today's to-dos with optional priorities, and a habits checklist. Small previous/next arrows step one day into the past or future (no date picker), updating the date, week strip, to-dos, and habits to match.
- **This Week** — weekly priorities plus a day-by-day planner for the current week, with to-dos, optional priority when adding, priorities, and quick add.
- **Calendar** — a month calendar with to-dos shown on each day and a detail panel for the selected day's to-dos and habits.
- **Goals** — goals sorted by day, month, or year, with progress tracking and easy period navigation.
- **Vision Board** — upload a picture of your vision board and keep notes about it underneath, stored locally with your planner.
- **Habit Tracking** — an overview of which habits were completed on which dates, viewed by day, week, month, or year with period navigation and a jump-to-now button. Click any day up to today to tick or untick that habit; each habit only appears from the day it was created, and removes from view once you stop tracking it.
- **Meals** — plan breakfast, lunch, dinner, and an optional snack for each day, sorted by day, week, or month with period navigation and autosave.
- **My Library** — a personal reading shelf for finished books with covers, authors, optional series, ratings, genres, page counts, notes, and finished dates. Add a book by ISBN to look up its title, author, pages, genre, description, and cover from the Google Books API; the cover is downloaded and stored locally, the description appears in book details separately from your own notes. Pricing comes from the free Near Fine API (buyer country Denmark, DKK): the saved price is the average item price across offers (shipping excluded), ignoring zero-price offers unless every returned price is 0, in which case the price is saved as 0. Choose between three shelf styles (**Bookshelf**, **Bookcase**, and **Dark bookcase**) and sort your shelves by newest added (default), finished date, or series — with each series on its own shelf and standalone books on their own shelves. In Settings (available while on My Library), independently turn on **Show estimated library value** (total of saved prices in the top-right corner, grouped by currency) and **Show book count** (total books in the top-right corner). Open any book and choose **Edit book** to change its details, cover, rating, and notes — changes save automatically. Finishing books also earns XP (`2 + floor(pages / 50)`) and coins (`1 + floor(pages / 100)`), leveling up every 100 XP, and books already in the library count retroactively. Removing a book from the library removes the XP and coins it awarded, while cats already bought stay owned. A **Cats** button in the My Library header opens a **Cat companions** window showing your level, XP progress, and coins, and letting you buy cats once you reach their level (levels 2–4, grouped at 50, 100, or 150 coins by level) and toggle which owned cats roam the shelves; the orange tabby starts owned and roaming.
- **Custom pages** — create your own pages from reusable components:
  - Today's to-dos
  - Habits
  - Progress donut
  - Daily goals
  - Library shelf
- **Reorderable sidebar** — drag pages up and down in the sidebar to rearrange them. Built-in pages stay above the “My pages” label and custom pages stay below it; your order is remembered locally.
- **Color schemes** — seven base themes (Rose, Ocean, Forest, Lavender, Sunset, Buttercup, and Midnight) plus four seasonal schemes (Spring, Summer, Fall, and Christmas) in their own **Seasonal schemes** section, all applied across the whole app. Each seasonal theme adds its own decoration under the sidebar title — festive Christmas lights, Fall leaves, Spring blossoms, and Summer suns.
- **Autosave by default** — adding, editing, ticking, deleting, and reordering all save automatically as you go. There is no separate save step and no way to accidentally lose changes by forgetting to click Save.
- **Local persistence** — planner data is saved in a local SQLite database, so it survives restarts and works offline, except for the optional ISBN lookup on My Library.

## Tech stack

- **Desktop shell:** [Tauri 2](https://tauri.app/) (Rust)
- **Frontend:** React 18 + TypeScript
- **Build tool:** Vite 6
- **Database:** SQLite via `@tauri-apps/plugin-sql`
- **HTTP:** `@tauri-apps/plugin-http` (Rust-side fetch for the optional Google Books and Near Fine lookups)
- **Fonts:** Fraunces, DM Sans, and Allura, bundled locally through `@fontsource/*` packages

## Architecture

Breeze is a single-window Tauri desktop app. The React frontend renders all pages and talks to SQLite through Tauri's SQL plugin; the Rust side is intentionally small and registers the SQL plugin plus the HTTP plugin used for the Google Books and Near Fine lookups on My Library.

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
│   │   ├── nickname.ts         # User nickname setting and default
│   │   ├── navOrder.ts         # Sidebar built-in page order persistence
│   │   ├── SettingsMenu.tsx    # Sidebar settings popover
│   │   └── NavIcon.tsx         # Inline SVG navigation icons
│   ├── features/
│   │   ├── today/              # TodayView, HabitsCard, habitData, streakData, Donut
│   │   ├── week/               # WeekView, DayCard, weekData
│   │   ├── calendar/           # CalendarView
│   │   ├── goals/              # GoalsView, goalsData
│   │   ├── visionBoard/        # VisionBoardView, visionBoardData
│   │   ├── habits/             # HabitTrackerView
│   │   ├── meals/              # MealsView, mealsData
│   │   ├── library/            # LibraryView, BookForm, BookCover, LibraryCat, booksData, shelfStyle, bookSort, googleBooks, nearfine, libraryValue
│   │   └── custom/             # Custom page builder, data queries, and widget renderers
│   └── assets/                 # Cat animation assets
├── src-tauri/
│   ├── src/main.rs             # Tauri entry point and SQL + HTTP plugin registration
│   ├── tauri.conf.json         # App identity, window settings, bundle targets, icons
│   ├── capabilities/           # Tauri permissions
│   └── icons/                  # App icons
├── assets/                     # Source app icon artwork
├── scripts/                    # Helper scripts (make-icon.py builds the macOS icon)
├── .data/                      # Local dev database copies (gitignored)
├── AGENTS.md                   # Repository conventions for coding agents
└── package.json
```

### Data layer

- SQLite is the single source of truth for planner data.
- The schema in `src/shared/db.ts` defines `items`, `habits`, `habitLog`, `goals`, `books`, `meals`, `usageStreak`, `visionBoard`, `customPages`, `customPageComponents`, `bookRewards`, and `ownedCats`.
- Each feature owns its queries and mutations in a dedicated data module (`weekData.ts`, `habitData.ts`, `streakData.ts`, `goalsData.ts`, `booksData.ts`, `catProgress.ts`, `visionBoardData.ts`, `customPagesData.ts`).
- Components reload data from the database after mutations instead of keeping long-lived local copies that could drift between pages.
- Dates are handled with local-date helpers in `src/shared/dates.ts` rather than UTC conversions, so day boundaries stay correct in local time zones.
- Book cover images and the vision board picture are resized and stored as local data URLs inside SQLite, keeping the database self-contained.
- Books also store the ISBN, average price from Near Fine (`price`, nullable), its currency code (`currency`), and the Google Books description (`description`); older databases are migrated automatically by adding the columns when missing. User notes stay in `notes`.
- UI preferences (selected color scheme, nickname, shelf style, book sort order, and whether to show the estimated library value and book count) are stored in `localStorage`; planner content stays in SQLite.

### UI and styling

- All styling lives in `src/styles.css`, using semantic CSS variables rather than hardcoded colors.
- Themes are applied through `document.documentElement.dataset.theme`, with a matching variable palette for each theme.
- Fonts and visual assets are bundled locally. The only external network requests are the optional Google Books API and Near Fine pricing lookups made from the My Library page when you choose to look up an ISBN.

## Privacy and network use

Breeze is local-first, but no longer fully offline.

- **Local data** — planner content (to-dos, habits, goals, books, vision board, custom pages) is stored only in local SQLite; preferences live in `localStorage`.
- **No accounts, telemetry, or cloud sync** — Breeze has no sign-in, analytics, crash reporting, or remote storage.
- **Network requests** — the only time Breeze uses the internet is when you click **Look up ISBN** on **My Library**:
  - Google Books API (`https://www.googleapis.com/books/v1/volumes`) for book details (title, author, pages, genre, description, cover), using your `VITE_GOOGLE_BOOKS_API_KEY`.
  - `books.google.com` to download the cover image, which is then resized and saved locally in SQLite.
  - Near Fine API (`https://nearfine.com/api/v3/search?query=<ISBN>&country=DK`) for the average DKK price; no API key is needed.
- Only the ISBN and Google Books API key are sent in those requests. Your notes, ratings, finished dates, and other planner data are never uploaded.
- Every other page works without internet access. Without a Google Books key, ISBN lookup shows an explanation instead of calling the API.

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

### Configure the Google Books API key

ISBN lookup in **My Library** uses the Google Books API for book details and covers, and the free Near Fine API (`https://nearfine.com/api/v3/search?query=<ISBN>&country=DK`, no key needed) for average pricing. Copy `.env.example` to `.env` and paste your Google Books key:

```bash
cp .env.example .env
```

```dotenv
VITE_GOOGLE_BOOKS_API_KEY=your_key_here
```

`.env` is gitignored and never committed. Vite reads this value at build time and bundles it into the production frontend, so `npm run tauri build` includes the key inside the built app and DMG. Breeze is not fully offline: only the My Library ISBN lookup calls Google Books and Near Fine; all other pages work offline. Without a key, ISBN lookup shows an explanation instead of calling the API.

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

## Built with OpenCode and free AI models

Breeze was developed with the help of [OpenCode](https://opencode.ai) and free AI models. The project is a practical example of building a polished, local-first desktop application through human–AI collaboration.
