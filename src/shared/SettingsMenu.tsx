import { useEffect, useRef, useState } from "react";
import { shelfStyles, type ShelfStyle } from "../features/library/shelfStyle";
import { seasonalThemes, themes, type ThemeId, type ThemeOption } from "./theme";

interface Props {
  theme: ThemeId;
  onChange: (theme: ThemeId) => void;
  nickname: string;
  onNicknameChange: (nickname: string) => void;
  showShelfStyle?: boolean;
  shelfStyle?: ShelfStyle;
  onShelfStyleChange?: (style: ShelfStyle) => void;
  showLibraryOptions?: boolean;
  showLibraryValue?: boolean;
  onShowLibraryValueChange?: (show: boolean) => void;
  showLibraryCount?: boolean;
  onShowLibraryCountChange?: (show: boolean) => void;
}

function ThemeOptions({ options, theme, onChange }: {
  options: ThemeOption[];
  theme: ThemeId;
  onChange: (theme: ThemeId) => void;
}) {
  return (
    <div className="theme-grid">
      {options.map((t) => (
        <button type="button" key={t.id}
          className={`theme-option${t.id === theme ? " active" : ""}`}
          aria-pressed={t.id === theme} onClick={() => onChange(t.id)}>
          <span className="theme-swatch" aria-hidden="true">
            {t.swatch.map((c, i) => <i key={i} style={{ background: c }} />)}
          </span>
          <span>{t.name}</span>
        </button>
      ))}
    </div>
  );
}

export default function SettingsMenu({
  theme,
  onChange,
  nickname,
  onNicknameChange,
  showShelfStyle = false,
  shelfStyle,
  onShelfStyleChange,
  showLibraryOptions = false,
  showLibraryValue = false,
  onShowLibraryValueChange,
  showLibraryCount = false,
  onShowLibraryCountChange,
}: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="settings" ref={rootRef}>
      <button type="button" className="settings-toggle" aria-expanded={open}
        aria-controls="theme-settings" onClick={() => setOpen((v) => !v)}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
        <span>Settings</span>
      </button>
      {open && (
        <div className="settings-panel" id="theme-settings" role="group" aria-label="Color scheme">
          <div className="settings-title">Color scheme</div>
          <ThemeOptions options={themes} theme={theme} onChange={onChange} />
          <div className="settings-section">
            <div className="settings-title">Seasonal schemes</div>
            <ThemeOptions options={seasonalThemes} theme={theme} onChange={onChange} />
          </div>
          <div className="settings-section">
            <label className="settings-title" htmlFor="nickname-setting">Your name</label>
            <input id="nickname-setting" type="text" className="settings-input"
              value={nickname} maxLength={40} autoComplete="off"
              placeholder="What should Breeze call you?"
              onChange={(e) => onNicknameChange(e.target.value)} />
            <small className="settings-hint">Used in greetings across Breeze.</small>
          </div>
          {showShelfStyle && shelfStyle && onShelfStyleChange && (
            <div className="settings-section">
              <div className="settings-title">Bookshelf style</div>
              <div className="shelf-style-grid">
                {shelfStyles.map((s) => (
                  <button type="button" key={s.id}
                    className={`shelf-style-option${s.id === shelfStyle ? " active" : ""}`}
                    aria-pressed={s.id === shelfStyle} onClick={() => onShelfStyleChange(s.id)}>
                    {s.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          {showLibraryOptions && (onShowLibraryValueChange || onShowLibraryCountChange) && (
            <div className="settings-section">
              <div className="settings-title">Library page</div>
              {onShowLibraryValueChange && (
                <label className="settings-check">
                  <input type="checkbox" checked={showLibraryValue}
                    onChange={(e) => onShowLibraryValueChange(e.target.checked)} />
                  <span>Show estimated library value</span>
                </label>
              )}
              {onShowLibraryCountChange && (
                <label className="settings-check">
                  <input type="checkbox" checked={showLibraryCount}
                    onChange={(e) => onShowLibraryCountChange(e.target.checked)} />
                  <span>Show book count</span>
                </label>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
