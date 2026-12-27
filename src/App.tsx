import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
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
import { getStoredNavOrder, saveNavOrder } from "./shared/navOrder";
import { getStoredShelfStyle, saveShelfStyle, type ShelfStyle } from "./features/library/shelfStyle";
import CustomPageView from "./features/custom/CustomPageView";
import CustomPageForm from "./features/custom/CustomPageForm";
import type { CustomComponentId } from "./features/custom/components";
import {
  createCustomPage,
  deleteCustomPage,
  getCustomPages,
  reorderCustomPages,
  updateCustomPage,
  type CustomPage,
} from "./features/custom/customPagesData";

type DragItem =
  | { kind: "builtin"; id: NavPage }
  | { kind: "custom"; id: number };

type DropTarget =
  | { kind: "builtin"; id: NavPage | "end"; position: "before" | "after" }
  | { kind: "custom"; id: number | "end"; position: "before" | "after" };

function moveItem<T>(list: T[], dragged: T, target: T | null, position: "before" | "after") {
  const next = list.filter((item) => item !== dragged);
  if (!target) {
    next.push(dragged);
  } else {
    const index = next.indexOf(target);
    if (index < 0) return null;
    next.splice(index + (position === "after" ? 1 : 0), 0, dragged);
  }
  return next.every((item, i) => item === list[i]) ? null : next;
}

export default function App() {
  const [page, setPage] = useState<string>("Today");
  const [builtinPages, setBuiltinPages] = useState<NavPage[]>(() => getStoredNavOrder());
  const [customPages, setCustomPages] = useState<CustomPage[]>([]);
  const [pageForm, setPageForm] = useState<{ page?: CustomPage } | null>(null);
  const [pageError, setPageError] = useState("");
  const [dragItem, setDragItem] = useState<DragItem | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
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

  const endDrag = () => {
    setDragItem(null);
    setDropTarget(null);
  };

  const moveBuiltin = (dragged: NavPage, target: NavPage | null, position: "before" | "after") => {
    const next = moveItem(builtinPages, dragged, target, position);
    if (!next) return;
    setBuiltinPages(next);
    saveNavOrder(next);
  };

  const moveCustom = (draggedId: number, targetId: number | null, position: "before" | "after") => {
    const dragged = customPages.find((p) => p.id === draggedId);
    if (!dragged) return;
    const target = targetId == null ? null : customPages.find((p) => p.id === targetId) ?? null;
    if (targetId != null && !target) return;
    const next = moveItem(customPages, dragged, target, position);
    if (!next) return;
    setCustomPages(next);
    void reorderCustomPages(next.map((p) => p.id))
      .then(loadPages)
      .then(() => setPageError(""))
      .catch((e: unknown) => {
        setPageError(`Could not reorder custom pages: ${e}`);
        void loadPages().catch(() => {});
      });
  };

  const startDrag = (e: DragEvent<HTMLButtonElement>, item: DragItem) => {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", item.kind === "builtin" ? item.id : `custom:${item.id}`);
    setDragItem(item);
    setDropTarget(null);
  };

  const dragOverItem = (e: DragEvent<HTMLButtonElement>, target: DragItem) => {
    if (!dragItem || dragItem.kind !== target.kind) return;
    if (dragItem.id === target.id) {
      setDropTarget(null);
      return;
    }
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const rect = e.currentTarget.getBoundingClientRect();
    const position = e.clientY < rect.top + rect.height / 2 ? "before" : "after";
    setDropTarget(target.kind === "builtin"
      ? { kind: "builtin", id: target.id, position }
      : { kind: "custom", id: target.id, position });
  };

  const dropOnItem = (e: DragEvent<HTMLButtonElement>, target: DragItem) => {
    if (!dragItem || dragItem.kind !== target.kind) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const position = e.clientY < rect.top + rect.height / 2 ? "before" : "after";
    if (dragItem.kind === "builtin" && target.kind === "builtin") {
      moveBuiltin(dragItem.id, target.id, position);
    } else if (dragItem.kind === "custom" && target.kind === "custom") {
      moveCustom(dragItem.id, target.id, position);
    }
    endDrag();
  };

  return (
    <>
      <div className="app">
        <nav>
          <h2>Breeze</h2>
          {builtinPages.map((p) => {
            const dragging = dragItem?.kind === "builtin" && dragItem.id === p;
            const dropPos = dropTarget?.kind === "builtin" && dropTarget.id === p
              ? dropTarget.position : null;
            return (
              <button key={p} draggable
                className={`${p === page ? "active" : ""}${dragging ? " nav-dragging" : ""}${dropPos ? ` nav-drop-${dropPos}` : ""}`}
                onClick={() => setPage(p)}
                onDragStart={(e) => startDrag(e, { kind: "builtin", id: p })}
                onDragEnd={endDrag}
                onDragOver={(e) => dragOverItem(e, { kind: "builtin", id: p })}
                onDrop={(e) => dropOnItem(e, { kind: "builtin", id: p })}>
                <NavIcon page={p} />
                <span>{p}</span>
              </button>
            );
          })}
          <div className={`nav-section-label${dropTarget?.kind === "builtin" && dropTarget.id === "end" ? " nav-drop-end" : ""}`}
            onDragOver={(e) => {
              if (dragItem?.kind !== "builtin") return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              setDropTarget({ kind: "builtin", id: "end", position: "after" });
            }}
            onDrop={(e) => {
              if (dragItem?.kind !== "builtin") return;
              e.preventDefault();
              moveBuiltin(dragItem.id, null, "after");
              endDrag();
            }}>
            My pages
          </div>
          {customPages.map((p) => {
            const id = `custom:${p.id}`;
            const dragging = dragItem?.kind === "custom" && dragItem.id === p.id;
            const dropPos = dropTarget?.kind === "custom" && dropTarget.id === p.id
              ? dropTarget.position : null;
            return (
              <button key={id} draggable
                className={`${id === page ? "active" : ""}${dragging ? " nav-dragging" : ""}${dropPos ? ` nav-drop-${dropPos}` : ""}`}
                onClick={() => setPage(id)}
                onDragStart={(e) => startDrag(e, { kind: "custom", id: p.id })}
                onDragEnd={endDrag}
                onDragOver={(e) => dragOverItem(e, { kind: "custom", id: p.id })}
                onDrop={(e) => dropOnItem(e, { kind: "custom", id: p.id })}>
                <NavIcon page={id} />
                <span>{p.name}</span>
              </button>
            );
          })}
          <button type="button"
            className={`nav-new-page${dropTarget?.kind === "custom" && dropTarget.id === "end" ? " nav-drop-end" : ""}`}
            onClick={() => setPageForm({})}
            onDragOver={(e) => {
              if (dragItem?.kind !== "custom") return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              setDropTarget({ kind: "custom", id: "end", position: "after" });
            }}
            onDrop={(e) => {
              if (dragItem?.kind !== "custom") return;
              e.preventDefault();
              moveCustom(dragItem.id, null, "after");
              endDrag();
            }}>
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
