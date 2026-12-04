import {
  DEFAULT_SCHEDULE,
  THEMES,
  type DefaultScheduleEntry,
  type ThemeId,
} from "@/lib/themes";
import type { ThemeConfig } from "@/lib/themeConfig";

type ThemeOption = {
  id: ThemeId;
  greeting: string | null;
};

export type ThemeDecisionReason =
  | "automatic"
  | "default"
  | "schedule"
  | "preview"
  | `manual until ${string}`;

export type ThemeDecision = {
  theme: ThemeId;
  greeting: string | null;
  reason: ThemeDecisionReason;
};

export function getTodayInIndia(): string {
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

export function resolveThemeDecision(
  config: ThemeConfig,
  today: string,
  previewTheme: string | null,
  themeOptions: readonly ThemeOption[],
  defaultSchedule: readonly DefaultScheduleEntry[]
): ThemeDecision {
  const isAllowedTheme = (value: unknown): value is ThemeId =>
    typeof value === "string" &&
    themeOptions.some((themeOption) => themeOption.id === value);
  const validPreview = isAllowedTheme(previewTheme) ? previewTheme : null;
  const validBaseTheme: ThemeId = isAllowedTheme(config.base_theme)
    ? config.base_theme
    : "base";
  const manualTheme = isAllowedTheme(config.theme) ? config.theme : null;
  const scheduledRow = config.schedule
    .filter((row) => today >= row.start_date && today <= row.end_date)
    .sort((a, b) => b.start_date.localeCompare(a.start_date))[0];
  const monthDay = today.slice(5);
  const defaultRow = defaultSchedule.find((row) =>
    row.start <= row.end
      ? monthDay >= row.start && monthDay <= row.end
      : monthDay >= row.start || monthDay <= row.end
  );

  let theme: ThemeId;
  let reason: ThemeDecisionReason;
  if (validPreview) {
    theme = validPreview;
    reason = "preview";
  } else if (
    config.mode === "manual" &&
    manualTheme &&
    (config.until === null || !config.until || today <= config.until)
  ) {
    theme = manualTheme;
    reason = config.until
      ? `manual until ${config.until}`
      : "manual until no end date";
  } else if (scheduledRow) {
    theme = scheduledRow.theme;
    reason = "schedule";
  } else if (defaultRow) {
    theme = defaultRow.theme;
    reason = "schedule";
  } else {
    theme = validBaseTheme;
    reason = config.mode === "manual" || validBaseTheme !== "base"
      ? "automatic"
      : "default";
  }

  const themeGreeting = themeOptions.find(
    (themeOption) => themeOption.id === theme
  )?.greeting;
  const scheduledGreeting =
    scheduledRow?.theme === theme
      ? scheduledRow.greeting
      : defaultRow?.theme === theme
        ? defaultRow.greeting
        : null;
  const configuredGreeting =
    typeof config.greeting_text === "string" && config.greeting_text.trim()
      ? config.greeting_text
      : null;
  const greeting =
    theme !== "base" && config.greeting_enabled === true
      ? configuredGreeting || scheduledGreeting || themeGreeting || null
      : null;

  return {
    theme,
    greeting,
    reason,
  };
}

export function getThemeDecision(
  config: ThemeConfig,
  today = getTodayInIndia()
): ThemeDecision {
  return resolveThemeDecision(
    config,
    today,
    null,
    THEMES.map(({ id, greeting }) => ({ id, greeting })),
    DEFAULT_SCHEDULE
  );
}

function serializeForInlineScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function createThemeDecisionScript(config: ThemeConfig): string {
  const safeConfig = serializeForInlineScript(config);
  const themeOptions = serializeForInlineScript(
    THEMES.map(({ id, greeting }) => ({ id, greeting }))
  );
  const defaultSchedule = serializeForInlineScript(DEFAULT_SCHEDULE);
  const decisionFunction = resolveThemeDecision.toString();
  const dateFunction = getTodayInIndia.toString();

  return `(() => {
    const config = ${safeConfig};
    const themeOptions = ${themeOptions};
    const defaultSchedule = ${defaultSchedule};
    const resolveThemeDecision = ${decisionFunction};
    const getTodayInIndia = ${dateFunction};
    let previewTheme = null;
    try {
      const requestedTheme = new URLSearchParams(window.location.search).get("theme");
      const themeIds = themeOptions.map((themeOption) => themeOption.id);
      if (themeIds.includes(requestedTheme)) {
        previewTheme = requestedTheme;
        sessionStorage.setItem("nh-theme-preview", requestedTheme);
      } else {
        const rememberedTheme = sessionStorage.getItem("nh-theme-preview");
        if (themeIds.includes(rememberedTheme)) previewTheme = rememberedTheme;
      }
    } catch {}
    const decision = resolveThemeDecision(
      config,
      getTodayInIndia(),
      previewTheme,
      themeOptions,
      defaultSchedule
    );
    document.documentElement.dataset.theme = decision.theme;
    window.__NH_THEME = decision;
  })();`;
}
