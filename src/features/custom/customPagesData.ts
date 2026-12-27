import { getDb } from "../../shared/db";
import { isCustomComponentId, type CustomComponentId } from "./components";

export interface CustomPage {
  id: number;
  name: string;
  components: CustomComponentId[];
}

export async function getCustomPages(): Promise<CustomPage[]> {
  const db = await getDb();
  const pages = await db.select<{ id: number; name: string }[]>(
    "SELECT id, name FROM customPages ORDER BY position, id");
  const rows = await db.select<{ pageId: number; componentId: string }[]>(
    "SELECT pageId, componentId FROM customPageComponents ORDER BY pageId, position");
  return pages.map((p) => ({
    ...p,
    components: rows
      .filter((r) => r.pageId === p.id && isCustomComponentId(r.componentId))
      .map((r) => r.componentId as CustomComponentId),
  }));
}

async function insertComponents(pageId: number, components: CustomComponentId[]) {
  const db = await getDb();
  for (let i = 0; i < components.length; i++) {
    await db.execute(
      "INSERT INTO customPageComponents (pageId, componentId, position) VALUES ($1, $2, $3)",
      [pageId, components[i], i]);
  }
}

export async function createCustomPage(name: string, components: CustomComponentId[]) {
  const db = await getDb();
  const [next] = await db.select<{ next: number }[]>(
    "SELECT COALESCE(MAX(position), -1) + 1 AS next FROM customPages");
  const result = await db.execute("INSERT INTO customPages (name, position) VALUES ($1, $2)", [name, next.next]);
  if (result.lastInsertId == null) throw new Error("Could not determine the new page id");
  await insertComponents(result.lastInsertId, components);
  return result.lastInsertId;
}

export async function updateCustomPage(id: number, name: string, components: CustomComponentId[]) {
  const db = await getDb();
  await db.execute("UPDATE customPages SET name = $1 WHERE id = $2", [name, id]);
  await db.execute("DELETE FROM customPageComponents WHERE pageId = $1", [id]);
  await insertComponents(id, components);
}

export async function reorderCustomPages(ids: number[]) {
  const db = await getDb();
  for (let i = 0; i < ids.length; i++) {
    await db.execute("UPDATE customPages SET position = $1 WHERE id = $2", [i, ids[i]]);
  }
}

export async function deleteCustomPage(id: number) {
  const db = await getDb();
  await db.execute("DELETE FROM customPageComponents WHERE pageId = $1", [id]);
  await db.execute("DELETE FROM customPages WHERE id = $1", [id]);
}
