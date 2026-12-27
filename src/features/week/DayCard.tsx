import { useState } from "react";
import type { Item } from "../../shared/types";

interface Props {
  title: string;
  label?: string;
  className: string;
  items: Item[];
  onAdd: (title: string, isPriority: boolean) => void;
  onToggle: (i: Item) => void;
  onStar: (i: Item) => void;
  onDelete: (i: Item) => void;
  forcePriority?: boolean;
}

export default function DayCard({
  title, label, className, items, onAdd, onToggle, onStar, onDelete, forcePriority = false,
}: Props) {
  const [text, setText] = useState("");
  const [priority, setPriority] = useState(false);
  return (
    <section className={`card ${className}`}>
      <header><h3>{title}</h3><span>{label}</span></header>
      <ul>
        {items.map((i) => (
          <li key={i.id} className={`${i.isDone ? "done" : ""}${i.isPriority ? " todo-priority" : ""}`}>
            <label>
              <input type="checkbox" checked={!!i.isDone} onChange={() => onToggle(i)} />
              <span>{i.title}</span>
            </label>
            <button type="button" className={`priority-star${i.isPriority ? " on" : ""}`}
              aria-label={i.isPriority ? "Remove priority" : "Mark as priority"}
              aria-pressed={!!i.isPriority} onClick={() => onStar(i)}>
              {i.isPriority ? "★" : "☆"}
            </button>
            <button aria-label="Delete" onClick={() => onDelete(i)}>×</button>
          </li>
        ))}
      </ul>
      <form className="todo-add" onSubmit={(e) => {
        e.preventDefault();
        const clean = text.trim();
        if (clean) onAdd(clean, forcePriority ? true : priority);
        setText("");
        if (!forcePriority) setPriority(false);
      }}>
        <input value={text} onChange={(e) => setText(e.target.value)}
          placeholder="+ Add" aria-label={`Add to ${title}`} />
        {!forcePriority && (
          <button type="button" className={`priority-toggle${priority ? " on" : ""}`}
            aria-label="Mark new to-do as priority" aria-pressed={priority}
            title="Priority" onClick={() => setPriority((p) => !p)}>
            {priority ? "★" : "☆"}
          </button>
        )}
      </form>
    </section>
  );
}
