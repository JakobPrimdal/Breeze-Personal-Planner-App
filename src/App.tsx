import { useCallback, useEffect, useRef, useState } from "react";
import { key } from "./shared/dates";
import { getUsageDays, recordUsageDay } from "./features/today/streakData";
import TodayView from "./features/today/TodayView";
import WeekView from "./features/week/WeekView";
import CalendarView from "./features/calendar/CalendarView";
import GoalsView from "./features/goals/GoalsView";
import VisionBoardView from "./features/visionBoard/VisionBoardView";
import HabitTrackerView from "./features/habits/HabitTrackerView";
import LibraryView from "./features/library/LibraryView";
import NavIcon, { type NavPage } from "./shared/NavIcon";
import SettingsMenu from "./shared/SettingsMenu";
import { applyTheme, getStoredTheme, type ThemeId } from "./shared/theme";
import { getStoredShelfStyle, saveShelfStyle, type ShelfStyle } from "./features/library/shelfStyle";
import CustomPageView from "./features/custom/CustomPageView";
import CustomPageForm from "./features/custom/CustomPageForm";
import type { CustomComponentId } from "./features/custom/components";
import {
  createCustomPage,
  deleteCustomPage,
  getCustomPages,
  updateCustomPage,
  type CustomPage,
} from "./features/custom/customPagesData";

const pages: NavPage[] = ["Today", "This Week", "Calendar", "Goals", "Vision Board", "Habit Tracking", "My Library"];

export default function App() {
  const [page, setPage] = useState<string>("Today");
  const [customPages, setCustomPages] = useState<CustomPage[]>([]);
  const [pageForm, setPageForm] = useState<{ page?: CustomPage } | null>(null);
  const [pageError, setPageError] = useState("");
  const [theme, setTheme] = useState<ThemeId>(() => {
    const initial = getStoredTheme();
    applyTheme(initial, false);
    return initial;
  });
  useEffect(() => { applyTheme(theme); }, [theme]);
  const [shelfStyle, setShelfStyle] = useState<ShelfStyle>(() => getStoredShelfStyle());
  useEffect(() => { saveShelfStyle(shelfStyle); }, [shelfStyle]);
  const [usageDays, setUsageDays] = useState<number | null>(null);
  const [usageError, setUsageError] = useState("");
  const recordedDate = useRef("");

  // Using the app in any way records today as a day used (once per day)
  const recordUsage = useCallback(() => {
    const today = key(new Date());
    if (recordedDate.current === today) return;
    recordedDate.current = today;
    recordUsageDay(today)
      .then(getUsageDays)
      .then((days) => { setUsageDays(days); setUsageError(""); })
      .catch((e: unknown) => {
        recordedDate.current = "";
        setUsageError(`Could not record today's use: ${e}`);
      });
  }, []);
  useEffect(() => {
    recordUsage();
    window.addEventListener("pointerdown", recordUsage);
    window.addEventListener("keydown", recordUsage);
    window.addEventListener("wheel", recordUsage, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", recordUsage);
      window.removeEventListener("keydown", recordUsage);
      window.removeEventListener("wheel", recordUsage);
    };
  }, [recordUsage]);

  const loadPages = useCallback(() => getCustomPages().then(setCustomPages), []);
  useEffect(() => {
    loadPages().catch((e: unknown) => setPageError(`Could not load custom pages: ${e}`));
  }, [loadPages]);

  const savePage = async (name: string, components: CustomComponentId[]) => {
    if (pageForm?.page) {
      await updateCustomPage(pageForm.page.id, name, components);
      await loadPages();
    } else {
      const id = await createCustomPage(name, components);
      await loadPages();
      setPage(`custom:${id}`);
    }
    setPageForm(null);
  };

  const removePage = async (id: number) => {
    try {
      await deleteCustomPage(id);
      await loadPages();
      setPage("Today");
    } catch (e) {
      setPageError(`Could not delete the page: ${e}`);
    }
  };

  const activeCustomPage = customPages.find((p) => `custom:${p.id}` === page);

  return (
    <>
      <div className="app">
        <nav>
          <h2>Breeze</h2>
          {pages.map((p) => (
            <button key={p} className={p === page ? "active" : ""} onClick={() => setPage(p)}>
              <NavIcon page={p} />
              <span>{p}</span>
            </button>
          ))}
          <div className="nav-section-label">My pages</div>
          {customPages.map((p) => {
            const id = `custom:${p.id}`;
            return (
              <button key={id} className={id === page ? "active" : ""} onClick={() => setPage(id)}>
                <NavIcon page={id} />
                <span>{p.name}</span>
              </button>
            );
          })}
          <button type="button" className="nav-new-page" onClick={() => setPageForm({})}>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span>New page</span>
          </button>
          <div className="nav-bottom">
            <SettingsMenu theme={theme} onChange={setTheme}
              showShelfStyle={page === "My Library"}
              shelfStyle={shelfStyle} onShelfStyleChange={setShelfStyle} />
            <small>Private to you</small>
            <small style={{ display: "block", fontSize: 10, opacity: 0.6, marginTop: 2 }}>
              Version 0.1
            </small>
          </div>
        </nav>
        <main>
          {pageError && <p role="alert">{pageError}</p>}
          {page === "Today" ? <TodayView usageDays={usageDays} usageError={usageError} />
            : page === "This Week" ? <WeekView />
            : page === "Calendar" ? <CalendarView />
            : page === "Goals" ? <GoalsView />
            : page === "Vision Board" ? <VisionBoardView />
            : page === "Habit Tracking" ? <HabitTrackerView />
            : page === "My Library" ? <LibraryView shelfStyle={shelfStyle} />
            : activeCustomPage ? (
              <CustomPageView page={activeCustomPage}
                onEdit={() => setPageForm({ page: activeCustomPage })}
                onDelete={() => { void removePage(activeCustomPage.id); }} />
            )
            : <TodayView usageDays={usageDays} usageError={usageError} />}
        </main>
      </div>
      {pageForm && (
        <CustomPageForm page={pageForm.page} onSave={savePage} onClose={() => setPageForm(null)} />
      )}
    </>
  );
}
