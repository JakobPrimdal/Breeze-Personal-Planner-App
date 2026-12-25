export default function Donut({ done, total, title = "Your day", empty = "Add a to-do to get started." }: {
  done: number;
  total: number;
  title?: string;
  empty?: string;
}) {
  const percent = total ? Math.round((done / total) * 100) : 0;
  return (
    <section className="card chart">
      <div className="donut" role="img" aria-label={`${percent}% done`}
        style={{ background: `conic-gradient(var(--plum) ${percent}%, var(--pink) 0)` }}>
        <strong>{percent}%</strong>
      </div>
      <div>
        <h3>{title}</h3>
        <p><i style={{ background: "var(--plum)" }} />{done} done</p>
        <p><i style={{ background: "var(--pink)" }} />{total - done} left</p>
        {!total && <p>{empty}</p>}
      </div>
    </section>
  );
}
