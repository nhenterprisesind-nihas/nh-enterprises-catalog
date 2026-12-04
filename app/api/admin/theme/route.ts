import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import {
  adminThemeJson,
  getAdminEmail,
  hasExactKeys,
  isISODate,
  isJsonRecord,
  revalidateSiteTheme,
  sanitizePlainText,
  themeScheduleColumns,
} from "@/lib/adminThemeApi";
import { createThemeConfigFromValues } from "@/lib/themeConfig";
import {
  getThemeDecision,
  getTodayInIndia,
} from "@/lib/themeDecision";
import { THEMES, isThemeId } from "@/lib/themes";
import { supabaseAdmin } from "@/lib/supabase-admin";

const SETTINGS_COLUMNS = "key,value,updated_at,updated_by";
const SETTINGS_KEYS = [
  "mode",
  "theme",
  "base_theme",
  "until",
  "greeting_enabled",
  "greeting_text",
] as const;
const SCHEDULE_PAGE_SIZE = 500;

async function loadAllScheduleRows(): Promise<{
  rows: Record<string, unknown>[];
  failed: boolean;
}> {
  const rows: Record<string, unknown>[] = [];

  for (let from = 0; ; from += SCHEDULE_PAGE_SIZE) {
    const { data, error } = await supabaseAdmin
      .from("theme_schedule")
      .select(themeScheduleColumns)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + SCHEDULE_PAGE_SIZE - 1);
    if (error) {
      return { rows: [], failed: true };
    }

    rows.push(...(data ?? []));
    if (!data || data.length < SCHEDULE_PAGE_SIZE) {
      return { rows, failed: false };
    }
  }
}

function formatSettings(
  config: ReturnType<typeof createThemeConfigFromValues>,
  updatedAt: string | null,
  updatedBy: string | null
) {
  return {
    mode: config.mode,
    theme: config.theme ?? "base",
    base_theme: config.base_theme,
    until: config.until ?? null,
    greeting_enabled: config.greeting_enabled ?? false,
    greeting_text: config.greeting_text ?? null,
    updated_at: updatedAt,
    updated_by: updatedBy,
  };
}

function formatActiveTheme(config: ReturnType<typeof createThemeConfigFromValues>) {
  const decision = getThemeDecision(config);
  const theme = THEMES.find(({ id }) => id === decision.theme);
  return {
    id: decision.theme,
    label: theme?.label ?? decision.theme,
    reason: decision.reason,
    greeting: decision.greeting,
  };
}

export async function GET() {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;

  try {
    const [settingsResult, scheduleResult] = await Promise.all([
      supabaseAdmin
        .from("site_settings")
        .select(SETTINGS_COLUMNS)
        .eq("key", "theme")
        .maybeSingle(),
      loadAllScheduleRows(),
    ]);

    if (settingsResult.error) {
      return adminThemeJson(
        { error: "Unable to load site theme settings." },
        500
      );
    }
    if (scheduleResult.failed) {
      return adminThemeJson(
        { error: "Unable to load the theme schedule." },
        500
      );
    }

    const rows = scheduleResult.rows;
    const config = createThemeConfigFromValues(
      settingsResult.data?.value,
      rows
    );
    return adminThemeJson({
      settings: formatSettings(
        config,
        settingsResult.data?.updated_at ?? null,
        settingsResult.data?.updated_by ?? null
      ),
      schedule: rows,
      active: formatActiveTheme(config),
    });
  } catch {
    return adminThemeJson({ error: "Unable to load site theme settings." }, 500);
  }
}

export async function PUT(request: NextRequest) {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return adminThemeJson({ error: "Invalid JSON request body." }, 400);
  }
  if (!isJsonRecord(body) || !hasExactKeys(body, SETTINGS_KEYS)) {
    return adminThemeJson({ error: "Invalid theme settings." }, 400);
  }
  if (body.mode !== "auto" && body.mode !== "manual") {
    return adminThemeJson({ error: "Choose Automatic or Manual mode." }, 400);
  }
  if (!isThemeId(body.theme)) {
    return adminThemeJson({ error: "Choose a valid festival theme." }, 400);
  }
  const baseTheme = THEMES.find(({ id }) => id === body.base_theme);
  if (!baseTheme || baseTheme.group !== "yearround") {
    return adminThemeJson({ error: "Choose a valid year-round theme." }, 400);
  }
  if (body.until !== null && !isISODate(body.until)) {
    return adminThemeJson({ error: "Enter a valid end date or leave it blank." }, 400);
  }
  if (body.mode === "manual" && typeof body.until === "string") {
    try {
      if (body.until < getTodayInIndia()) {
        return adminThemeJson(
          { error: "The manual theme end date cannot be earlier than today." },
          400
        );
      }
    } catch {
      return adminThemeJson(
        { error: "Unable to validate the manual theme end date." },
        500
      );
    }
  }
  if (typeof body.greeting_enabled !== "boolean") {
    return adminThemeJson({ error: "Choose whether the greeting is enabled." }, 400);
  }
  if (body.greeting_text !== null && typeof body.greeting_text !== "string") {
    return adminThemeJson({ error: "Greeting text must be plain text." }, 400);
  }

  const greetingText =
    typeof body.greeting_text === "string"
      ? sanitizePlainText(body.greeting_text)
      : "";
  if (Array.from(greetingText).length > 120) {
    return adminThemeJson(
      { error: "Greeting text must be at most 120 characters." },
      400
    );
  }

  try {
    const adminEmail = await getAdminEmail();
    if (!adminEmail) {
      return adminThemeJson(
        { error: "Unable to identify the administrator." },
        500
      );
    }

    const updatedAt = new Date().toISOString();
    const { data, error } = await supabaseAdmin
      .from("site_settings")
      .upsert(
        {
          key: "theme",
          value: {
            mode: body.mode,
            theme: body.theme,
            base_theme: baseTheme.id,
            until: body.until,
            greeting_enabled: body.greeting_enabled,
            greeting_text: greetingText || null,
          },
          updated_at: updatedAt,
          updated_by: adminEmail,
        },
        { onConflict: "key" }
      )
      .select(SETTINGS_COLUMNS)
      .single();

    if (error || !data) {
      return adminThemeJson(
        { error: "Unable to save site theme settings." },
        500
      );
    }

    revalidateSiteTheme();
    return adminThemeJson({ success: true, settings: data });
  } catch {
    return adminThemeJson(
      { error: "Unable to save site theme settings." },
      500
    );
  }
}
