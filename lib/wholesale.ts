import "server-only";

import { supabaseAdmin } from "@/lib/supabase-admin";
import { WHOLESALE_RULES } from "@/lib/wholesale-rules";

export { WHOLESALE_RULES } from "@/lib/wholesale-rules";

type WholesaleMemberStatus = "requested" | "active" | "revoked" | null;

export interface WholesaleStatus {
  eligible: boolean;
  status: WholesaleMemberStatus;
  validUntil: string | null;
  daysLeft: number | null;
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
    throw new Error("Unable to determine today's date in Asia/Kolkata.");
  }

  return `${year}-${month}-${day}`;
}

export async function getWholesaleStatus(
  userId: string
): Promise<WholesaleStatus> {
  const { data, error } = await supabaseAdmin
    .from("wholesale_members")
    .select("status, valid_until")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error("Unable to load wholesale membership status.");
  }

  const status =
    data?.status === "requested" ||
    data?.status === "active" ||
    data?.status === "revoked"
      ? data.status
      : null;
  const validUntil =
    typeof data?.valid_until === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(data.valid_until)
      ? data.valid_until
      : null;
  const today = getTodayInKolkata();
  const eligible =
    status === "active" && validUntil !== null && validUntil >= today;
  const daysLeft =
    status === "active" && validUntil !== null
      ? Math.max(
          0,
          Math.floor(
            (Date.parse(`${validUntil}T00:00:00Z`) -
              Date.parse(`${today}T00:00:00Z`)) /
              86_400_000
          )
        )
      : null;

  return { eligible, status, validUntil, daysLeft };
}
