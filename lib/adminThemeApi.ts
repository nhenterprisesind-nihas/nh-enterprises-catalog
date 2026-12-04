import "server-only";

import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
import { isThemeId, type ThemeId } from "@/lib/themes";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export function adminThemeJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

export function isJsonRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function hasExactKeys(
  value: Record<string, unknown>,
  requiredKeys: readonly string[],
  optionalKeys: readonly string[] = []
): boolean {
  const allowed = new Set([...requiredKeys, ...optionalKeys]);
  return (
    requiredKeys.every((key) =>
      Object.prototype.hasOwnProperty.call(value, key)
    ) &&
    Object.keys(value).every((key) => allowed.has(key))
  );
}

export function isISODate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

export function sanitizePlainText(value: string): string {
  return value
    .trim()
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, "")
    .trim();
}

export type ThemeScheduleInput = {
  theme: ThemeId;
  start_date: string;
  end_date: string;
  greeting: string | null;
};

export function parseThemeScheduleInput(
  value: unknown
): { input: ThemeScheduleInput } | { error: string } {
  if (
    !isJsonRecord(value) ||
    !hasExactKeys(
      value,
      ["theme", "start_date", "end_date"],
      ["greeting"]
    )
  ) {
    return { error: "Invalid theme schedule entry." };
  }
  if (!isThemeId(value.theme)) {
    return { error: "Choose a valid theme." };
  }
  if (!isISODate(value.start_date) || !isISODate(value.end_date)) {
    return { error: "Enter valid start and end dates." };
  }

  const duration =
    (Date.parse(`${value.end_date}T00:00:00.000Z`) -
      Date.parse(`${value.start_date}T00:00:00.000Z`)) /
    86_400_000;
  if (duration < 0) {
    return { error: "The end date must be on or after the start date." };
  }
  if (duration >= 60) {
    return { error: "A schedule range can be at most 60 days long." };
  }

  if (
    value.greeting !== undefined &&
    value.greeting !== null &&
    typeof value.greeting !== "string"
  ) {
    return { error: "Schedule greeting must be plain text." };
  }
  const greeting =
    typeof value.greeting === "string"
      ? sanitizePlainText(value.greeting) || null
      : null;

  return {
    input: {
      theme: value.theme,
      start_date: value.start_date,
      end_date: value.end_date,
      greeting,
    },
  };
}

export async function getAdminEmail(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  return error || !user?.email ? null : user.email;
}

export function revalidateSiteTheme(): void {
  revalidatePath("/", "layout");
  revalidateTag("site-theme", { expire: 0 });
}

export const themeScheduleColumns =
  "id,theme,start_date,end_date,greeting,created_by,created_at";
