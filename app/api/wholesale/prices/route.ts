import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/requireUser";
import { getWholesalePrices } from "@/lib/wholesale-prices";
import { getWholesaleStatus, WHOLESALE_RULES } from "@/lib/wholesale";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function GET() {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;

  try {
    const status = await getWholesaleStatus(user.id);
    if (!status.eligible) {
      return NextResponse.json(
        { error: "Active wholesale membership is required." },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const result = await getWholesalePrices();
    if (!result.ok) {
      return NextResponse.json(
        { error: "Wholesale prices are temporarily unavailable. Please try again later." },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { prices: result.prices, minOrderValue: WHOLESALE_RULES.minOrderValue },
      { headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to load wholesale prices." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
