import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/requireUser";
import { getWholesaleStatus, WHOLESALE_RULES } from "@/lib/wholesale";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function GET() {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;

  try {
    const status = await getWholesaleStatus(user.id);
    return NextResponse.json(
      {
        ...status,
        rules: {
          minOrderValue: WHOLESALE_RULES.minOrderValue,
          membershipFee: WHOLESALE_RULES.membershipFee,
          membershipMonths: WHOLESALE_RULES.membershipMonths,
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to load wholesale status." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
