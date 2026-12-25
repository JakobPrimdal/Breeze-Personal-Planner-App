import { useState } from "react";
import type { Item } from "../../shared/types";

interface Props {
  title: string;
  label?: string;
  className: string;
  items: Item[];
  onAdd: (title: string) => void;
  onToggle: (i: Item) => void;
  onStar: (i: Item) => void;
  onDelete: (i: Item) => void;
}

export default function DayCard({ title, label, className, items, onAdd, onToggle, onStar, onDelete }: Props) {
  const [text, setText] = useState("");
  return (
    <section className={`card ${className}`}>
      <header><h3>{title}</h3><span>{label}</span></header>
      <ul>
        {items.map((i) => (
          <li key={i.id} className={i.isDone ? "done" : ""}>
            <label>
              <input type="checkbox" checked={!!i.isDone} onChange={() => onToggle(i)} />
              <span>{i.title}</span>
            </label>
            <button aria-label="Priority" onClick={() => onStar(i)}>{i.isPriority ? "★" : "☆"}</button>
            <button aria-label="Delete" onClick={() => onDelete(i)}>×</button>
          </li>
        ))}
      </ul>
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) onAdd(text.trim()); setText(""); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="+ Add" aria-label={`Add to ${title}`} />
      </form>
    </section>
  );
}
