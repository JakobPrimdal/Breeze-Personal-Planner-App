import { useEffect, useState } from "react";
import { customComponents, type CustomComponentId } from "./components";
import type { CustomPage } from "./customPagesData";

interface Props {
  page?: CustomPage;
  onSave: (name: string, components: CustomComponentId[]) => Promise<void>;
  onClose: () => void;
}

export default function CustomPageForm({ page, onSave, onClose }: Props) {
  const [name, setName] = useState(page?.name ?? "");
  const [selected, setSelected] = useState<CustomComponentId[]>(page?.components ?? []);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const toggle = (id: CustomComponentId) => {
    setSelected((prev) => prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError("Give your page a name."); return; }
    if (!selected.length) { setError("Choose at least one component."); return; }
    setSaving(true);
    setError("");
    try {
      await onSave(name.trim(), selected);
    } catch (err) {
      setError(`Could not save the page: ${err}`);
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal custom-page-modal" role="dialog" aria-modal="true"
        aria-label={page ? "Edit page" : "Create a new page"} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>×</button>
        <span className="script">{page ? "make it yours" : "a fresh start"}</span>
        <h2>{page ? "Edit page" : "Create a new page"}</h2>
        <form className="custom-page-form" onSubmit={submit}>
          <label className="field">
            Page name
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Morning routine" maxLength={40} />
          </label>
          <fieldset className="component-picker">
            <legend className="field-label">Components</legend>
            {customComponents.map((c) => {
              const on = selected.includes(c.id);
              return (
                <label key={c.id} className={`component-option${on ? " selected" : ""}`}>
                  <input type="checkbox" checked={on} onChange={() => toggle(c.id)} />
                  <span>
                    <strong>{c.name}</strong>
                    <small>{c.description}</small>
                  </span>
                </label>
              );
            })}
          </fieldset>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="form-actions">
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? "Saving…" : page ? "Save changes" : "Create page"}
            </button>
            <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
}
