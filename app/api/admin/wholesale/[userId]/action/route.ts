import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { supabaseAdmin } from "@/lib/supabase-admin";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };
const USER_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

type RouteContext = { params: Promise<{ userId: string }> };
type WholesaleMemberStatus = "requested" | "active" | "revoked";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toISOString().slice(0, 10) === value;
}

function getTodayInKolkata(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  if (!year || !month || !day) {
    throw new Error("Unable to determine today's date.");
  }
  return `${year}-${month}-${day}`;
}

function addMonths(dateString: string, months: number): string {
  const [year, month, day] = dateString.split("-").map(Number);
  const targetMonthStart = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(
      targetMonthStart.getUTCFullYear(),
      targetMonthStart.getUTCMonth() + 1,
      0
    )
  ).getUTCDate();
  targetMonthStart.setUTCDate(Math.min(day, lastDay));
  return targetMonthStart.toISOString().slice(0, 10);
}

async function getAdminEmail(): Promise<string> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user?.email) {
    throw new Error("Unable to identify the administrator.");
  }
  return user.email;
}

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;

  try {
    const { userId } = await context.params;
    if (!USER_ID_PATTERN.test(userId)) {
      return json({ error: "Invalid member id." }, 400);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return json({ error: "Invalid JSON request body." }, 400);
    }
    if (!isRecord(body) || typeof body.action !== "string") {
      return json({ error: "Invalid wholesale action." }, 400);
    }
    const action = body.action;
    if (
      action !== "activate" &&
      action !== "renew" &&
      action !== "revoke" &&
      action !== "reinstate"
    ) {
      return json({ error: "Invalid wholesale action." }, 400);
    }

    const { data: member, error: memberError } = await supabaseAdmin
      .from("wholesale_members")
      .select("user_id,status,business_name,valid_until")
      .eq("user_id", userId)
      .maybeSingle();
    if (memberError) {
      return json({ error: "Unable to load wholesale member." }, 500);
    }
    if (!member) {
      return json({ error: "Wholesale member not found." }, 404);
    }

    if (action === "revoke" || action === "reinstate") {
      const currentStatus = member.status as WholesaleMemberStatus;
      if (
        action === "revoke" &&
        currentStatus !== "requested" &&
        currentStatus !== "active"
      ) {
        return json({ error: "Only requested or active members can be revoked." }, 409);
      }
      if (action === "reinstate" && currentStatus !== "revoked") {
        return json({ error: "Only revoked members can be reinstated." }, 409);
      }

      const status = action === "revoke" ? "revoked" : "requested";
      const { data, error } = await supabaseAdmin
        .from("wholesale_members")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("user_id", userId)
        .eq("status", currentStatus)
        .select("user_id,status,valid_from,valid_until,updated_at")
        .maybeSingle();
      if (error) {
        return json({ error: "Unable to update wholesale membership." }, 500);
      }
      if (!data) {
        return json(
          { error: "Membership changed. Refresh and try again." },
          409
        );
      }
      return json({ success: true, member: data });
    }

    if (
      (action === "activate" && member.status !== "requested") ||
      (action === "renew" && member.status !== "active")
    ) {
      return json(
        {
          error:
            action === "activate"
              ? "Only requested members can be activated."
              : "Only active members can be renewed.",
        },
        409
      );
    }

    const amount = body.fee_amount;
    const paymentReference =
      typeof body.payment_reference === "string"
        ? body.payment_reference.trim()
        : "";
    const validFrom = body.valid_from;
    const validForMonths = body.valid_for_months;
    if (
      typeof amount !== "number" ||
      !Number.isFinite(amount) ||
      amount < 0 ||
      amount > 1_000_000 ||
      Math.abs(amount * 100 - Math.round(amount * 100)) > 0.0000001
    ) {
      return json({ error: "Enter a valid fee amount." }, 400);
    }
    if (amount > 0 && !paymentReference) {
      return json(
        { error: "Payment reference is required when the fee is above zero." },
        400
      );
    }
    if (paymentReference.length > 200) {
      return json({ error: "Payment reference must be at most 200 characters." }, 400);
    }
    if (!isDate(validFrom)) {
      return json({ error: "Enter a valid start date." }, 400);
    }
    if (
      typeof validForMonths !== "number" ||
      !Number.isInteger(validForMonths) ||
      validForMonths < 1 ||
      validForMonths > 60
    ) {
      return json({ error: "Validity must be from 1 to 60 months." }, 400);
    }

    const today = getTodayInKolkata();
    if (validFrom > today) {
      return json({ error: "Valid from cannot be a future date." }, 400);
    }
    const currentValidUntil = isDate(member.valid_until)
      ? member.valid_until
      : today;
    const startForExpiry =
      action === "renew" && currentValidUntil > today
        ? currentValidUntil
        : action === "renew"
          ? today
          : validFrom;
    const validUntil = addMonths(startForExpiry, validForMonths);
    if (action === "activate" && validUntil < today) {
      return json(
        { error: "The selected validity period has already expired." },
        400
      );
    }
    const paidAt = new Date().toISOString();
    let adminEmail: string;
    try {
      adminEmail = await getAdminEmail();
    } catch {
      return json({ error: "Unable to identify the administrator." }, 500);
    }

    const { data: payment, error: paymentError } = await supabaseAdmin
      .from("wholesale_fee_payments")
      .insert({
        user_id: userId,
        business_name: member.business_name,
        amount,
        reference: paymentReference || null,
        paid_at: paidAt,
        valid_until: validUntil,
        recorded_by: adminEmail,
      })
      .select("id")
      .single();
    if (paymentError || !payment) {
      return json({ error: "Unable to record the membership payment." }, 500);
    }

    const { data: updatedMember, error: updateError } = await supabaseAdmin
      .from("wholesale_members")
      .update({
        status: "active",
        fee_amount: amount,
        fee_reference: paymentReference || null,
        fee_paid_at: paidAt,
        valid_from: validFrom,
        valid_until: validUntil,
        approved_by: adminEmail,
        approved_at: paidAt,
        updated_at: paidAt,
      })
      .eq("user_id", userId)
      .eq("status", member.status)
      .select(
        "user_id,status,fee_amount,fee_reference,fee_paid_at,valid_from,valid_until,approved_by,approved_at,updated_at"
      )
      .maybeSingle();

    if (updateError || !updatedMember) {
      const { error: rollbackError } = await supabaseAdmin
        .from("wholesale_fee_payments")
        .delete()
        .eq("id", payment.id);
      if (rollbackError) {
        console.error("Could not roll back an incomplete wholesale payment.");
      }
      return json(
        {
          error: updateError
            ? "Unable to update wholesale membership."
            : "Membership changed. Refresh and try again.",
        },
        updateError ? 500 : 409
      );
    }

    return json({
      success: true,
      member: updatedMember,
      paymentId: payment.id,
    });
  } catch {
    return json({ error: "Unable to update wholesale membership." }, 500);
  }
}
