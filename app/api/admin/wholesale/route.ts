import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { supabaseAdmin } from "@/lib/supabase-admin";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };
const MEMBER_LIST_COLUMNS =
  "user_id,status,business_name,city,phone,valid_until,fee_amount,fee_reference,fee_paid_at,created_at";
const PAGE_SIZE = 500;

export async function GET() {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;

  try {
    const members: Record<string, unknown>[] = [];
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await supabaseAdmin
        .from("wholesale_members")
        .select(MEMBER_LIST_COLUMNS)
        .order("created_at", { ascending: false })
        .range(from, from + PAGE_SIZE - 1);
      if (error) {
        return NextResponse.json(
          { error: "Unable to load wholesale members." },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      members.push(...(data ?? []));
      if (!data || data.length < PAGE_SIZE) break;
    }

    return NextResponse.json({ members }, { headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json(
      { error: "Unable to load wholesale members." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
