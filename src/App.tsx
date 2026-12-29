import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { key } from "./shared/dates";
import { getUsageDays, recordUsageDay } from "./features/today/streakData";
import TodayView from "./features/today/TodayView";
import WeekView from "./features/week/WeekView";
import CalendarView from "./features/calendar/CalendarView";
import GoalsView from "./features/goals/GoalsView";
import VisionBoardView from "./features/visionBoard/VisionBoardView";
import HabitTrackerView from "./features/habits/HabitTrackerView";
import MealsView from "./features/meals/MealsView";
import LibraryView from "./features/library/LibraryView";
import StatsView from "./features/stats/StatsView";
import NavIcon, { type NavPage } from "./shared/NavIcon";
import SettingsMenu from "./shared/SettingsMenu";
import { applyTheme, getStoredTheme, type ThemeId } from "./shared/theme";
import { getStoredNavOrder, saveNavOrder } from "./shared/navOrder";
import { getStoredNickname, saveNickname } from "./shared/nickname";
import { getStoredShelfStyle, saveShelfStyle, type ShelfStyle } from "./features/library/shelfStyle";
import {
  getStoredShowLibraryCount,
  getStoredShowLibraryValue,
  saveShowLibraryCount,
  saveShowLibraryValue,
} from "./features/library/libraryValue";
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
  const dropTargetRef = useRef<DropTarget | null>(null);
  const justDraggedRef = useRef(false);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const [theme, setTheme] = useState<ThemeId>(() => {
    const initial = getStoredTheme();
    applyTheme(initial, false);
    return initial;
  });
  useEffect(() => { applyTheme(theme); }, [theme]);
  const [nickname, setNickname] = useState<string>(() => getStoredNickname());
  useEffect(() => { saveNickname(nickname); }, [nickname]);
  const [shelfStyle, setShelfStyle] = useState<ShelfStyle>(() => getStoredShelfStyle());
  useEffect(() => { saveShelfStyle(shelfStyle); }, [shelfStyle]);
  const [showLibraryValue, setShowLibraryValue] = useState<boolean>(() => getStoredShowLibraryValue());
  useEffect(() => { saveShowLibraryValue(showLibraryValue); }, [showLibraryValue]);
  const [showLibraryCount, setShowLibraryCount] = useState<boolean>(() => getStoredShowLibraryCount());
  useEffect(() => { saveShowLibraryCount(showLibraryCount); }, [showLibraryCount]);
  const [usageDays, setUsageDays] = useState<number | null>(null);
  const [usageError, setUsageError] = useState("");
  const [appVersion, setAppVersion] = useState("");
  const recordedDate = useRef("");
  useEffect(() => {
    getVersion().then(setAppVersion).catch(() => {});
  }, []);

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

  useEffect(() => () => {
    dragCleanupRef.current?.();
  }, []);

  const setDrop = (next: DropTarget | null) => {
    const prev = dropTargetRef.current;
    if (prev && next && prev.kind === next.kind && prev.id === next.id && prev.position === next.position) {
      return;
    }
    if (!prev && !next) return;
    dropTargetRef.current = next;
    setDropTarget(next);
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

  const dropTargetAt = (item: DragItem, clientX: number, clientY: number): DropTarget | null => {
    const nav = document.querySelector("nav");
    if (!nav) return null;
    const navRect = nav.getBoundingClientRect();
    if (clientX < navRect.left - 24 || clientX > navRect.right + 24
      || clientY < navRect.top || clientY > navRect.bottom) return null;
    const els = Array.from(document.querySelectorAll<HTMLElement>(
      `nav [data-nav-kind="${item.kind}"]`));
    const draggedId = String(item.id);
    const others = els.filter((el) => el.dataset.navId !== draggedId);
    if (!others.length) return null;
    for (const el of others) {
      const rect = el.getBoundingClientRect();
      if (clientY < rect.top + rect.height / 2) {
        return item.kind === "builtin"
          ? { kind: "builtin", id: el.dataset.navId as NavPage, position: "before" }
          : { kind: "custom", id: Number(el.dataset.navId), position: "before" };
      }
    }
    const last = others[others.length - 1];
    return item.kind === "builtin"
      ? { kind: "builtin", id: last.dataset.navId as NavPage, position: "after" }
      : { kind: "custom", id: Number(last.dataset.navId), position: "after" };
  };

  const beginPageDrag = (e: ReactPointerEvent<HTMLButtonElement>, item: DragItem) => {
    if (e.button !== 0) return;
    dragCleanupRef.current?.();
    justDraggedRef.current = false;
    const startX = e.clientX;
    const startY = e.clientY;
    const pointerId = e.pointerId;
    let active = false;
    try {
      e.currentTarget.setPointerCapture(pointerId);
    } catch {
      // Pointer capture is best-effort; window listeners still track the drag
    }

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      if (!active) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) return;
        active = true;
        justDraggedRef.current = true;
        setDragItem(item);
      }
      ev.preventDefault();
      setDrop(dropTargetAt(item, ev.clientX, ev.clientY));
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      dragCleanupRef.current = null;
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanup();
      if (!active) return;
      const target = dropTargetAt(item, ev.clientX, ev.clientY);
      if (target) {
        if (item.kind === "builtin" && target.kind === "builtin") {
          moveBuiltin(item.id, target.id === "end" ? null : target.id, target.position);
        } else if (item.kind === "custom" && target.kind === "custom") {
          moveCustom(item.id, target.id === "end" ? null : target.id, target.position);
        }
      }
      setDragItem(null);
      setDrop(null);
      window.setTimeout(() => { justDraggedRef.current = false; }, 0);
    };

    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanup();
      if (active) {
        setDragItem(null);
        setDrop(null);
        window.setTimeout(() => { justDraggedRef.current = false; }, 0);
      }
    };

    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    dragCleanupRef.current = cleanup;
  };

  const openPage = (id: string) => {
    if (justDraggedRef.current) return;
    setPage(id);
  };

  return (
    <>
      <div className="app">
        <nav>
          <h2>Breeze</h2>
          <div className="season-decor" aria-hidden="true">
            {Array.from({ length: 7 }, (_, i) => <i key={i} />)}
          </div>
          {builtinPages.map((p) => {
            const dragging = dragItem?.kind === "builtin" && dragItem.id === p;
            const dropPos = dropTarget?.kind === "builtin" && dropTarget.id === p
              ? dropTarget.position : null;
            return (
              <button key={p} data-nav-kind="builtin" data-nav-id={p}
                className={`${p === page ? "active" : ""}${dragging ? " nav-dragging" : ""}${dropPos ? ` nav-drop-${dropPos}` : ""}`}
                onClick={() => openPage(p)}
                onPointerDown={(e) => beginPageDrag(e, { kind: "builtin", id: p })}>
                <NavIcon page={p} />
                <span>{p}</span>
              </button>
            );
          })}
          <div className="nav-section-label">My pages</div>
          {customPages.map((p) => {
            const id = `custom:${p.id}`;
            const dragging = dragItem?.kind === "custom" && dragItem.id === p.id;
            const dropPos = dropTarget?.kind === "custom" && dropTarget.id === p.id
              ? dropTarget.position : null;
            return (
              <button key={id} data-nav-kind="custom" data-nav-id={String(p.id)}
                className={`${id === page ? "active" : ""}${dragging ? " nav-dragging" : ""}${dropPos ? ` nav-drop-${dropPos}` : ""}`}
                onClick={() => openPage(id)}
                onPointerDown={(e) => beginPageDrag(e, { kind: "custom", id: p.id })}>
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
            <button type="button" className={`nav-stats${page === "Stats" ? " active" : ""}`}
              onClick={() => openPage("Stats")}>
              <NavIcon page="Stats" />
              <span>Stats</span>
            </button>
            <SettingsMenu theme={theme} onChange={setTheme}
              nickname={nickname} onNicknameChange={setNickname}
              showShelfStyle={page === "My Library"}
              shelfStyle={shelfStyle} onShelfStyleChange={setShelfStyle}
              showLibraryOptions={page === "My Library"}
              showLibraryValue={showLibraryValue}
              onShowLibraryValueChange={setShowLibraryValue}
              showLibraryCount={showLibraryCount}
              onShowLibraryCountChange={setShowLibraryCount} />
            <small>Private to you</small>
            {appVersion && (
              <small style={{ display: "block", fontSize: 10, opacity: 0.6, marginTop: 2 }}>
                Version v. {appVersion}
              </small>
            )}
          </div>
        </nav>
        <main>
          {pageError && <p role="alert">{pageError}</p>}
          {page === "Today" ? <TodayView usageDays={usageDays} usageError={usageError} nickname={nickname} />
            : page === "This Week" ? <WeekView />
            : page === "Calendar" ? <CalendarView />
            : page === "Goals" ? <GoalsView />
            : page === "Vision Board" ? <VisionBoardView />
            : page === "Habit Tracking" ? <HabitTrackerView />
            : page === "Meals" ? <MealsView />
            : page === "My Library" ? (
              <LibraryView shelfStyle={shelfStyle} showValue={showLibraryValue} showCount={showLibraryCount} />
            )
            : page === "Stats" ? <StatsView />
            : activeCustomPage ? (
              <CustomPageView page={activeCustomPage}
                onEdit={() => setPageForm({ page: activeCustomPage })}
                onDelete={() => { void removePage(activeCustomPage.id); }} />
            )
            : <TodayView usageDays={usageDays} usageError={usageError} nickname={nickname} />}
        </main>
      </div>
      {pageForm && (
        <CustomPageForm page={pageForm.page} onSave={savePage} onClose={() => setPageForm(null)} />
      )}
    </>
  );
}
