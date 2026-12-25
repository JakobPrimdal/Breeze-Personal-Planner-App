export default function Donut({ done, total }: { done: number; total: number }) {
  const percent = total ? Math.round((done / total) * 100) : 0;
  return (
    <section className="card chart">
      <div className="donut" role="img" aria-label={`${percent}% done`}
        style={{ background: `conic-gradient(var(--plum) ${percent}%, var(--pink) 0)` }}>
        <strong>{percent}%</strong>
      </div>
      <div>
        <h3>Your day</h3>
        <p><i style={{ background: "var(--plum)" }} />{done} done</p>
        <p><i style={{ background: "var(--pink)" }} />{total - done} left</p>
        {!total && <p>Add a to-do to get started.</p>}
      </div>
    </section>
  );
}
