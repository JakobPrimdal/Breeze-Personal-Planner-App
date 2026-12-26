import { useState } from "react";
import type { CustomPage } from "./customPagesData";
import CustomComponent from "./CustomComponent";

interface Props {
  page: CustomPage;
  onEdit: () => void;
  onDelete: () => void;
}

export default function CustomPageView({ page, onEdit, onDelete }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [version, setVersion] = useState(0);

  return (
    <>
      <div className="custom-page-head">
        <div>
          <span className="script">made by you</span>
          <h1>{page.name}</h1>
          <p className="lede">
            Your page with {page.components.length} {page.components.length === 1 ? "component" : "components"}.
          </p>
        </div>
        <div className="custom-page-actions">
          {confirming ? (
            <>
              <button type="button" className="btn-danger custom-confirm-delete" onClick={onDelete}>
                Yes, delete
              </button>
              <button type="button" className="btn-ghost" onClick={() => setConfirming(false)}>Cancel</button>
            </>
          ) : (
            <>
              <button type="button" className="btn-secondary" onClick={onEdit}>Edit page</button>
              <button type="button" className="btn-ghost" onClick={() => setConfirming(true)}>Delete page</button>
            </>
          )}
        </div>
      </div>
      {page.components.length ? (
        <div className="custom-page-grid">
          {page.components.map((id) => (
            <CustomComponent key={`${id}:${version}`} id={id} onChanged={() => setVersion((v) => v + 1)} />
          ))}
        </div>
      ) : (
        <p className="hint">This page has no components yet. Edit it to add some.</p>
      )}
    </>
  );
}
