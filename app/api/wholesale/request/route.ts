import { NextResponse } from "next/server";
import { normalizeIndianMobileNumber } from "@/lib/indian-mobile";
import { requireUser } from "@/lib/auth/requireUser";
import { sendWholesaleRequestAlert } from "@/lib/orderAlert";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { isWholesaleRequestRateLimited } from "@/lib/wholesale-request-rate-limit";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };
const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function getMembershipStatus(userId: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin
    .from("wholesale_members")
    .select("status")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error("Unable to read wholesale membership.");
  return typeof data?.status === "string" ? data.status : null;
}

function existingMembershipResponse(status: string | null): NextResponse | null {
  if (status === "active") {
    return json({
      success: true,
      status,
      message: "Your wholesale access is already active.",
    });
  }
  if (status === "revoked") {
    return json(
      { error: "Wholesale access has been revoked. Please contact us." },
      403
    );
  }
  return null;
}

export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON request body." }, 400);
  }
  if (!isRecord(body)) {
    return json({ error: "Invalid request body." }, 400);
  }

  const businessName =
    typeof body.business_name === "string" ? body.business_name.trim() : "";
  const city = typeof body.city === "string" ? body.city.trim() : "";
  const rawNote =
    typeof body.note === "string" ? body.note.trim() : body.note;
  const note = rawNote === undefined || rawNote === "" ? null : rawNote;
  const rawGstin =
    typeof body.gstin === "string" ? body.gstin.trim().toUpperCase() : body.gstin;
  const gstin = rawGstin === undefined || rawGstin === "" ? null : rawGstin;
  const phone =
    typeof body.phone === "string"
      ? normalizeIndianMobileNumber(body.phone)
      : null;

  if (businessName.length < 2 || businessName.length > 100) {
    return json(
      { error: "Business name must be between 2 and 100 characters." },
      400
    );
  }
  if (!city || city.length > 60) {
    return json({ error: "City is required and must be at most 60 characters." }, 400);
  }
  if (!phone) {
    return json(
      { error: "Enter a valid 10-digit Indian mobile number." },
      400
    );
  }
  if (gstin !== null && (typeof gstin !== "string" || !GSTIN_PATTERN.test(gstin))) {
    return json({ error: "Enter a valid 15-character GSTIN." }, 400);
  }
  if (note !== null && (typeof note !== "string" || note.length > 300)) {
    return json({ error: "Note must be at most 300 characters." }, 400);
  }

  try {
    const existingStatus = await getMembershipStatus(user.id);
    const existingResponse = existingMembershipResponse(existingStatus);
    if (existingResponse) return existingResponse;

    const rateLimited = await isWholesaleRequestRateLimited(user.id);
    if (rateLimited) {
      return json(
        { error: "Too many requests. Please try again later." },
        429
      );
    }

    const memberDetails = {
      business_name: businessName,
      gstin,
      phone,
      city,
      note,
    };

    if (existingStatus === "requested") {
      const { data, error } = await supabaseAdmin
        .from("wholesale_members")
        .update({
          ...memberDetails,
          status: "requested",
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id)
        .eq("status", "requested")
        .select("user_id")
        .maybeSingle();
      if (error) throw new Error("Unable to update wholesale request.");
      if (!data) {
        const latestResponse = existingMembershipResponse(
          await getMembershipStatus(user.id)
        );
        if (latestResponse) return latestResponse;
        return json(
          { error: "Wholesale request status changed. Please try again." },
          409
        );
      }
    } else {
      const { error } = await supabaseAdmin
        .from("wholesale_members")
        .insert({ user_id: user.id, ...memberDetails, status: "requested" });
      if (error) {
        if (error.code === "23505") {
          const latestStatus = await getMembershipStatus(user.id);
          const latestResponse = existingMembershipResponse(latestStatus);
          if (latestResponse) return latestResponse;
          return json(
            { error: "Wholesale request status changed. Please try again." },
            409
          );
        }
        throw new Error("Unable to create wholesale request.");
      }
    }

    try {
      await sendWholesaleRequestAlert(businessName, city);
    } catch {
      console.warn("Wholesale request alert failed.");
    }

    return json({
      success: true,
      status: "requested",
      message: "Your wholesale access request has been submitted.",
    });
  } catch {
    return json(
      { error: "Unable to submit wholesale request. Please try again later." },
      500
    );
  }
}
