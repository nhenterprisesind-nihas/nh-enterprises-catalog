import "server-only";

import { unstable_cache } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { isThemeId, type ThemeId } from "@/lib/themes";

export type ThemeScheduleRow = {
  theme: ThemeId;
  start_date: string;
  end_date: string;
  greeting: string | null;
};

export type ThemeConfig = {
  mode: "auto" | "manual";
  theme?: ThemeId;
  base_theme: ThemeId;
  until?: string | null;
  greeting_enabled?: boolean;
  greeting_text?: string | null;
  schedule: ThemeScheduleRow[];
};

const FALLBACK_CONFIG: ThemeConfig = {
  mode: "auto",
  base_theme: "base",
  schedule: [],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isISODate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function getYesterdayInIndia(): string {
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
    throw new Error("Unable to determine yesterday's date in Asia/Kolkata.");
  }

  const yesterday = new Date(`${year}-${month}-${day}T00:00:00.000Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  return yesterday.toISOString().slice(0, 10);
}

function normalizeScheduleRow(value: unknown): ThemeScheduleRow | null {
  if (!isRecord(value) || !isThemeId(value.theme)) {
    return null;
  }

  if (
    !isISODate(value.start_date) ||
    !isISODate(value.end_date) ||
    value.start_date > value.end_date
  ) {
    return null;
  }

  return {
    theme: value.theme,
    start_date: value.start_date,
    end_date: value.end_date,
    greeting: typeof value.greeting === "string" ? value.greeting : null,
  };
}

function normalizeSettings(value: unknown): Omit<ThemeConfig, "schedule"> {
  if (!isRecord(value)) {
    return { mode: "auto", base_theme: "base" };
  }

  const mode = value.mode === "manual" ? "manual" : "auto";
  const theme = isThemeId(value.theme) ? value.theme : undefined;
  const until =
    value.until === null || isISODate(value.until) ? value.until : null;

  return {
    mode: mode === "manual" && theme ? "manual" : "auto",
    ...(theme ? { theme } : {}),
    base_theme: isThemeId(value.base_theme) ? value.base_theme : "base",
    until,
    greeting_enabled:
      typeof value.greeting_enabled === "boolean"
        ? value.greeting_enabled
        : false,
    greeting_text:
      typeof value.greeting_text === "string" && value.greeting_text.trim()
        ? value.greeting_text
        : null,
  };
}

export function createThemeConfigFromValues(
  settingsValue: unknown,
  scheduleValues: readonly unknown[]
): ThemeConfig {
  if (!isRecord(settingsValue)) {
    return FALLBACK_CONFIG;
  }

  const schedule = scheduleValues
    .map((row) => normalizeScheduleRow(row))
    .filter((row): row is ThemeScheduleRow => row !== null);

  return {
    ...normalizeSettings(settingsValue),
    schedule,
  };
}

const getCachedThemeConfig = unstable_cache(
  async (): Promise<ThemeConfig> => {
    try {
      const yesterday = getYesterdayInIndia();
      const [settingsResult, scheduleResult] = await Promise.all([
        supabaseAdmin
          .from("site_settings")
          .select("value")
          .eq("key", "theme")
          .maybeSingle(),
        supabaseAdmin
          .from("theme_schedule")
          .select("theme,start_date,end_date,greeting")
          .gte("end_date", yesterday)
          .order("start_date", { ascending: false }),
      ]);

      if (settingsResult.error) {
        throw settingsResult.error;
      }
      if (scheduleResult.error) {
        throw scheduleResult.error;
      }
      if (!settingsResult.data) {
        return FALLBACK_CONFIG;
      }

      return createThemeConfigFromValues(
        settingsResult.data.value,
        scheduleResult.data ?? []
      );
    } catch (error) {
      console.error("Could not load the site theme configuration", error);
      return FALLBACK_CONFIG;
    }
  },
  ["site-theme-config"],
  { revalidate: 300, tags: ["site-theme"] }
);

export function getThemeConfig(): Promise<ThemeConfig> {
  return getCachedThemeConfig();
}
