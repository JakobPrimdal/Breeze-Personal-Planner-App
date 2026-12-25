import type { Book } from "./booksData";

const fallbacks = [
  "linear-gradient(150deg,#7a1248,#b84a78)",
  "linear-gradient(150deg,#8a651f,#c79c45)",
  "linear-gradient(150deg,#3f5d6b,#7fa3b3)",
  "linear-gradient(150deg,#59457a,#9b84c4)",
  "linear-gradient(150deg,#86413a,#d18d7a)",
  "linear-gradient(150deg,#2f6659,#82b8a6)",
];

interface Props {
  book: Pick<Book, "title" | "cover">;
  seed?: number;
  large?: boolean;
}

export default function BookCover({ book, seed = 0, large = false }: Props) {
  const className = `book-cover${large ? " large" : ""}`;
  if (book.cover) {
    return (
      <div className={className}>
        <img src={book.cover} alt={`Cover of ${book.title}`} />
      </div>
    );
  }
  const initials = book.title.trim().split(/\s+/).slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
  return (
    <div className={`${className} fallback`} role="img"
      aria-label={`Placeholder cover for ${book.title}`}
      style={{ background: fallbacks[Math.abs(seed) % fallbacks.length] }}>
      <span className="cover-initials">{initials}</span>
      <span className="cover-title">{book.title}</span>
    </div>
  );
}
