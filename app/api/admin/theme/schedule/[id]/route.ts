import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import {
  adminThemeJson,
  parseThemeScheduleInput,
  revalidateSiteTheme,
  themeScheduleColumns,
} from "@/lib/adminThemeApi";
import { supabaseAdmin } from "@/lib/supabase-admin";

type RouteContext = { params: Promise<{ id: string }> };

function isValidId(id: string): boolean {
  return id.length > 0 && id.length <= 128 && id.trim() === id;
}

export async function PUT(request: NextRequest, context: RouteContext) {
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
    const { id } = await context.params;
    if (!isValidId(id)) {
      return adminThemeJson({ error: "Invalid schedule entry id." }, 400);
    }

    const { data, error } = await supabaseAdmin
      .from("theme_schedule")
      .update(parsed.input)
      .eq("id", id)
      .select(themeScheduleColumns)
      .maybeSingle();
    if (error) {
      return adminThemeJson({ error: "Unable to update the schedule entry." }, 500);
    }
    if (!data) {
      return adminThemeJson({ error: "Schedule entry not found." }, 404);
    }

    revalidateSiteTheme();
    return adminThemeJson({ success: true, schedule: data });
  } catch {
    return adminThemeJson({ error: "Unable to update the schedule entry." }, 500);
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;

  try {
    const { id } = await context.params;
    if (!isValidId(id)) {
      return adminThemeJson({ error: "Invalid schedule entry id." }, 400);
    }

    const { data, error } = await supabaseAdmin
      .from("theme_schedule")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) {
      return adminThemeJson({ error: "Unable to remove the schedule entry." }, 500);
    }
    if (!data) {
      return adminThemeJson({ error: "Schedule entry not found." }, 404);
    }

    revalidateSiteTheme();
    return adminThemeJson({ success: true });
  } catch {
    return adminThemeJson({ error: "Unable to remove the schedule entry." }, 500);
  }
}
