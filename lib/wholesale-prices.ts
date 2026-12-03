import "server-only";

import Papa from "papaparse";
import type { Product } from "@/context/CartContext";
import { getProducts } from "@/lib/products";

type WholesalePriceRow = {
  id?: string;
  wholesale_price?: string;
};

function normalizeProductId(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function parsePrice(value: string | undefined): number | null {
  const trimmed = value?.trim();
  if (!trimmed || !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(trimmed)) {
    return null;
  }

  const price = Number(trimmed);
  return Number.isFinite(price) && price > 0 ? price : null;
}

export type WholesalePriceResult =
  | { ok: true; prices: Record<string, number> }
  | { ok: false; prices: Record<string, number> };

export async function getWholesalePrices(): Promise<WholesalePriceResult> {
  const sheetUrl = process.env.WHOLESALE_SHEET_URL?.trim();
  if (!sheetUrl?.startsWith("https://")) {
    return { ok: false, prices: {} };
  }

  try {
    const response = await fetch(sheetUrl, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      console.warn(`Wholesale price fetch failed with status ${response.status}.`);
      return { ok: false, prices: {} };
    }

    const parsed = Papa.parse<WholesalePriceRow>(await response.text(), {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header) => header.trim().toLowerCase(),
    });
    if (parsed.errors.length > 0) {
      return { ok: false, prices: {} };
    }

    const products = await getProducts();
    const retailPrices = new Map<string, number>(
      products.map((product: Product) => [product.id, product.retail_price])
    );
    const prices: Record<string, number> = {};

    for (const row of parsed.data) {
      const id = normalizeProductId(row.id ?? "");
      const price = parsePrice(row.wholesale_price);
      const retailPrice = retailPrices.get(id);
      if (
        id &&
        price !== null &&
        retailPrice !== undefined &&
        Number.isFinite(retailPrice) &&
        price < retailPrice
      ) {
        prices[id] = price;
      }
    }

    return { ok: true, prices };
  } catch {
    return { ok: false, prices: {} };
  }
}
