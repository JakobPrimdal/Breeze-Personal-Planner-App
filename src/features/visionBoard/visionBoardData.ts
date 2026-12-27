import { getDb } from "../../shared/db";

export interface VisionBoard {
  image: string | null; // resized picture as a local data URL
  notes: string;
}

const BOARD_ID = 1;

export async function getVisionBoard(): Promise<VisionBoard> {
  const rows = await (await getDb()).select<VisionBoard[]>(
    "SELECT image, notes FROM visionBoard WHERE id = $1",
    [BOARD_ID]);
  return rows[0] ?? { image: null, notes: "" };
}

export async function saveVisionBoard(board: VisionBoard) {
  await (await getDb()).execute(
    `INSERT INTO visionBoard (id, image, notes) VALUES ($1, $2, $3)
     ON CONFLICT(id) DO UPDATE SET image = excluded.image, notes = excluded.notes`,
    [BOARD_ID, board.image, board.notes]);
}
