import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import {
  adminThemeJson,
  getAdminEmail,
  parseThemeScheduleInput,
  revalidateSiteTheme,
  themeScheduleColumns,
} from "@/lib/adminThemeApi";
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function POST(request: NextRequest) {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return adminThemeJson({ error: "Invalid JSON request body." }, 400);
  }

  const parsed = parseThemeScheduleInput(body);
  if ("error" in parsed) {
    return adminThemeJson({ error: parsed.error }, 400);
  }

  try {
    const adminEmail = await getAdminEmail();
    if (!adminEmail) {
      return adminThemeJson(
        { error: "Unable to identify the administrator." },
        500
      );
    }

    const { data, error } = await supabaseAdmin
      .from("theme_schedule")
      .insert({ ...parsed.input, created_by: adminEmail })
      .select(themeScheduleColumns)
      .single();
    if (error || !data) {
      return adminThemeJson({ error: "Unable to add the schedule entry." }, 500);
    }

    revalidateSiteTheme();
    return adminThemeJson({ success: true, schedule: data }, 201);
  } catch {
    return adminThemeJson({ error: "Unable to add the schedule entry." }, 500);
  }
}
