export function monday(d: Date) {
  return addDays(d, -((d.getDay() + 6) % 7));
}
export function addDays(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}
// Local date; toISOString() would shift the day in Denmark
export function key(d: Date) {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
export const short = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
// Month and year buckets for goals, as sortable local keys
export function monthKey(d: Date) {
  return key(d).slice(0, 7);
}
export function yearKey(d: Date) {
  return String(d.getFullYear());
}
// Parse a local yyyy-mm-dd key back into a local Date (never UTC)
export function fromKey(value: string) {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export const medium = (d: Date) =>
  d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
