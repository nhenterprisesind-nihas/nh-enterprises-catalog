import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { supabaseAdmin } from "@/lib/supabase-admin";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function GET() {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;

  try {
    const { count, error } = await supabaseAdmin
      .from("wholesale_members")
      .select("user_id", { count: "exact", head: true })
      .eq("status", "requested");
    if (error) {
      return NextResponse.json(
        { error: "Unable to load pending wholesale requests." },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { count: count ?? 0 },
      { headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to load pending wholesale requests." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
