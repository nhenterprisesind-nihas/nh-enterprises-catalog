import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { supabaseAdmin } from "@/lib/supabase-admin";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };
const USER_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type RouteContext = { params: Promise<{ userId: string }> };

function isValidUserId(userId: string): boolean {
  return USER_ID_PATTERN.test(userId);
}

export async function GET(
  _request: NextRequest,
  context: RouteContext
) {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;

  try {
    const { userId } = await context.params;
    if (!isValidUserId(userId)) {
      return NextResponse.json(
        { error: "Invalid member id." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const { data: member, error: memberError } = await supabaseAdmin
      .from("wholesale_members")
      .select(
        "user_id,status,business_name,gstin,phone,city,note,fee_amount,fee_reference,fee_paid_at,valid_from,valid_until,approved_by,approved_at,admin_notes,created_at,updated_at"
      )
      .eq("user_id", userId)
      .maybeSingle();
    if (memberError) {
      return NextResponse.json(
        { error: "Unable to load wholesale member." },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }
    if (!member) {
      return NextResponse.json(
        { error: "Wholesale member not found." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const [
      { data: authUser, error: authError },
      { data: payments, error: paymentsError },
      { data: orders, error: ordersError },
    ] = await Promise.all([
      supabaseAdmin.auth.admin.getUserById(userId),
      supabaseAdmin
        .from("wholesale_fee_payments")
        .select(
          "id,amount,reference,paid_at,valid_until,recorded_by,business_name"
        )
        .eq("user_id", userId)
        .order("paid_at", { ascending: false }),
      supabaseAdmin
        .from("orders")
        .select("order_no,created_at,grand_total")
        .eq("user_id", userId)
        .eq("price_type", "wholesale")
        .order("created_at", { ascending: false }),
    ]);

    if (authError || paymentsError || ordersError) {
      return NextResponse.json(
        { error: "Unable to load wholesale member history." },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        member,
        email: authUser.user?.email ?? null,
        payments: payments ?? [],
        orders: orders ?? [],
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to load wholesale member." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;

  try {
    const { userId } = await context.params;
    if (!isValidUserId(userId)) {
      return NextResponse.json(
        { error: "Invalid member id." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body) ||
      typeof (body as Record<string, unknown>).admin_notes !== "string"
    ) {
      return NextResponse.json(
        { error: "Admin notes must be text." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    const adminNotes = (
      body as Record<string, string>
    ).admin_notes.trim();
    if (adminNotes.length > 1000) {
      return NextResponse.json(
        { error: "Admin notes must be at most 1000 characters." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("wholesale_members")
      .update({
        admin_notes: adminNotes || null,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", userId)
      .select("user_id,admin_notes,updated_at")
      .maybeSingle();
    if (error) {
      return NextResponse.json(
        { error: "Unable to save admin notes." },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }
    if (!data) {
      return NextResponse.json(
        { error: "Wholesale member not found." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(data, { headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json(
      { error: "Unable to save admin notes." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
