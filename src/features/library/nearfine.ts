import { fetch } from "@tauri-apps/plugin-http";

export const NEARFINE_COUNTRY = "DK";
export const NEARFINE_CURRENCY = "DKK";

interface NearFineOffer {
  price?: number;
  currency?: string;
  buyer_price?: number;
  buyer_currency?: string;
}

interface NearFineResponse {
  offers?: NearFineOffer[];
  error?: string;
}

export interface AveragePrice {
  amount: number;
  currency: string;
}

interface PricedOffer {
  amount: number;
  currency: string;
}

// Use the price converted to the buyer's currency when Near Fine provides it,
// otherwise the seller's price (which is already in the buyer's currency).
function offerPrice(offer: NearFineOffer): PricedOffer | null {
  const hasBuyerPrice = typeof offer.buyer_price === "number" && Number.isFinite(offer.buyer_price);
  const hasPrice = typeof offer.price === "number" && Number.isFinite(offer.price);
  const amount = hasBuyerPrice ? offer.buyer_price as number : hasPrice ? offer.price as number : null;
  if (amount === null || amount < 0) return null;
  const rawCurrency = hasBuyerPrice
    ? offer.buyer_currency ?? offer.currency
    : offer.currency ?? offer.buyer_currency;
  const currency = (rawCurrency ?? NEARFINE_CURRENCY).trim().toUpperCase() || NEARFINE_CURRENCY;
  return { amount, currency };
}

// Average the listed item prices (shipping excluded). Offers priced at 0 are
// ignored when any non-zero price exists; if every price is 0 the average is 0.
export function averageOfferPrice(offers: NearFineOffer[]): AveragePrice | null {
  const priced = offers
    .map(offerPrice)
    .filter((offer): offer is PricedOffer => offer !== null);
  if (!priced.length) return null;

  const currencyCounts = new Map<string, number>();
  for (const offer of priced) {
    currencyCounts.set(offer.currency, (currencyCounts.get(offer.currency) ?? 0) + 1);
  }
  const currency = [...currencyCounts.entries()]
    .sort((a, b) => b[1] - a[1])[0]?.[0] ?? NEARFINE_CURRENCY;
  const inCurrency = priced.filter((offer) => offer.currency === currency);
  const nonZero = inCurrency.filter((offer) => offer.amount > 0);
  const counted = nonZero.length ? nonZero : inCurrency;
  const total = counted.reduce((sum, offer) => sum + offer.amount, 0);
  return {
    amount: Math.round((total / counted.length) * 100) / 100,
    currency,
  };
}

export async function getNearFineAveragePrice(isbn: string): Promise<AveragePrice | null> {
  const url = `https://nearfine.com/api/v3/search?query=${encodeURIComponent(isbn)}&country=${NEARFINE_COUNTRY}`;
  let res: Response;
  try {
    res = await fetch(url);
  } catch (e) {
    throw new Error(`Could not reach Near Fine: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (!res.ok) {
    let detail = "";
    try {
      const body = await res.json() as { error?: string };
      detail = body.error?.trim() ?? "";
    } catch {
      // Ignore unreadable error bodies and use the status message below
    }
    if (res.status === 429) {
      throw new Error(detail || "Near Fine rate limit reached. Try again later.");
    }
    throw new Error(detail || `Near Fine request failed (${res.status}).`);
  }
  const data = await res.json() as NearFineResponse;
  return averageOfferPrice(data.offers ?? []);
}
