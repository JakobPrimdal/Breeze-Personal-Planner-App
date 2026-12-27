import { fetch } from "@tauri-apps/plugin-http";
import { shrinkImage } from "./image";
import { getNearFineAveragePrice } from "./nearfine";

export interface IsbnLookupResult {
  isbn: string;
  title: string;
  author: string;
  pages: number | null;
  genre: string;
  description: string;
  coverUrl: string | null;
  price: { amount: number; currency: string } | null;
  priceError: string;
}

interface GoogleBooksResponse {
  items?: {
    volumeInfo?: {
      title?: string;
      authors?: string[];
      pageCount?: number;
      categories?: string[];
      description?: string;
      imageLinks?: { thumbnail?: string; smallThumbnail?: string };
    };
  }[];
}

// Google Books descriptions may contain simple HTML; keep just readable text.
function cleanDescription(raw: string | undefined): string {
  if (!raw) return "";
  const doc = new DOMParser().parseFromString(raw, "text/html");
  return (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
}

export function getGoogleBooksApiKey(): string {
  return (import.meta.env.VITE_GOOGLE_BOOKS_API_KEY ?? "").trim();
}

export function normalizeIsbn(input: string): string {
  return input.replace(/[\s-]/g, "").toUpperCase();
}

export function isValidIsbn(isbn: string): boolean {
  return /^\d{9}[\dX]$/.test(isbn) || /^\d{13}$/.test(isbn);
}

export async function lookupBookByIsbn(rawIsbn: string): Promise<IsbnLookupResult> {
  const isbn = normalizeIsbn(rawIsbn);
  if (!isValidIsbn(isbn)) throw new Error("Please enter a valid 10- or 13-digit ISBN.");
  const key = getGoogleBooksApiKey();
  if (!key) {
    throw new Error("Add VITE_GOOGLE_BOOKS_API_KEY to your .env file to look up books by ISBN.");
  }

  const url = `https://www.googleapis.com/books/v1/volumes?q=isbn:${encodeURIComponent(isbn)}&key=${encodeURIComponent(key)}`;
  let res: Response;
  try {
    res = await fetch(url);
  } catch (e) {
    throw new Error(`Could not reach Google Books: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (!res.ok) {
    let detail = "";
    try {
      const body = await res.json() as { error?: { message?: string } };
      detail = body.error?.message?.trim() ?? "";
    } catch {
      // Ignore unreadable error bodies and use the status message below
    }
    if (res.status === 400 || res.status === 403) {
      throw new Error(detail || "Google Books rejected the API key. Check VITE_GOOGLE_BOOKS_API_KEY.");
    }
    if (res.status === 429) throw new Error("Google Books quota exceeded. Try again later.");
    throw new Error(detail || `Google Books request failed (${res.status}).`);
  }

  const data = await res.json() as GoogleBooksResponse;
  const item = data.items?.[0];
  const info = item?.volumeInfo;
  if (!item || !info?.title) throw new Error(`No book found for ISBN ${isbn}.`);

  const rawImage = info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail ?? null;
  const coverUrl = rawImage ? rawImage.replace(/^http:\/\//, "https://") : null;

  // Pricing comes from Near Fine; a pricing failure still lets the book be looked up.
  let price: { amount: number; currency: string } | null = null;
  let priceError = "";
  try {
    price = await getNearFineAveragePrice(isbn);
  } catch (e) {
    priceError = e instanceof Error ? e.message : String(e);
  }

  return {
    isbn,
    title: info.title.trim(),
    author: (info.authors ?? []).map((a) => a.trim()).filter(Boolean).join(", "),
    pages: typeof info.pageCount === "number" && info.pageCount > 0 ? info.pageCount : null,
    genre: info.categories?.[0]?.trim() ?? "",
    description: cleanDescription(info.description),
    coverUrl,
    price,
    priceError,
  };
}

export async function downloadCoverDataUrl(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Cover download failed (${res.status})`);
  const headerType = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (headerType && !headerType.startsWith("image/")) throw new Error("Cover was not an image");
  const blob = await res.blob();
  const blobType = blob.type.toLowerCase();
  if (blobType && !blobType.startsWith("image/")) throw new Error("Cover was not an image");
  // The Tauri HTTP response can lose its MIME type on the blob; restore it
  // from the response header so the image data URL decodes correctly.
  const type = headerType.startsWith("image/") ? headerType
    : blobType.startsWith("image/") ? blobType
      : "image/jpeg";
  const imageBlob = blob.type === type ? blob : new Blob([blob], { type });
  return shrinkImage(imageBlob);
}
