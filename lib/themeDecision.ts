import { DEFAULT_SCHEDULE, THEMES } from "@/lib/themes";
import type { ThemeConfig } from "@/lib/themeConfig";

function serializeForInlineScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function createThemeDecisionScript(config: ThemeConfig): string {
  const safeConfig = serializeForInlineScript(config);
  const themeIds = serializeForInlineScript(THEMES.map(({ id }) => id));
  const themeGreetings = serializeForInlineScript(
    THEMES.map(({ id, greeting }) => ({ id, greeting }))
  );
  const defaultSchedule = serializeForInlineScript(DEFAULT_SCHEDULE);

  return `(() => {
    const config = ${safeConfig};
    const themeIds = ${themeIds};
    const themeGreetings = ${themeGreetings};
    const defaultSchedule = ${defaultSchedule};
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(new Date());
    const today = [
      parts.find((part) => part.type === "year")?.value,
      parts.find((part) => part.type === "month")?.value,
      parts.find((part) => part.type === "day")?.value
    ].join("-");
    const monthDay = today.slice(5);
    const scheduledRow = config.schedule
      .filter((row) => today >= row.start_date && today <= row.end_date)
      .sort((a, b) => b.start_date.localeCompare(a.start_date))[0];
    const defaultRow = defaultSchedule.find((row) =>
      row.start <= row.end
        ? monthDay >= row.start && monthDay <= row.end
        : monthDay >= row.start || monthDay <= row.end
    );
    let previewTheme = null;
    try {
      const requestedTheme = new URLSearchParams(window.location.search).get("theme");
      if (themeIds.includes(requestedTheme)) {
        previewTheme = requestedTheme;
        sessionStorage.setItem("nh-theme-preview", requestedTheme);
      } else {
        const rememberedTheme = sessionStorage.getItem("nh-theme-preview");
        if (themeIds.includes(rememberedTheme)) previewTheme = rememberedTheme;
      }
    } catch {}
    const manualIsActive =
      config.mode === "manual" &&
      themeIds.includes(config.theme) &&
      (config.until === null || !config.until || today <= config.until);
    const theme = previewTheme ||
      (manualIsActive ? config.theme : null) ||
      scheduledRow?.theme ||
      defaultRow?.theme ||
      config.base_theme;
    const defaultGreeting = themeGreetings.find((item) => item.id === theme)?.greeting;
    const scheduledGreeting =
      scheduledRow?.theme === theme
        ? scheduledRow.greeting
        : defaultRow?.theme === theme
          ? defaultRow.greeting
          : null;
    const greeting = theme !== "base" && config.greeting_enabled === true
      ? (typeof config.greeting_text === "string" && config.greeting_text.trim()) ||
        scheduledGreeting ||
        defaultGreeting ||
        null
      : null;
    document.documentElement.dataset.theme = theme;
    window.__NH_THEME = { theme, greeting };
  })();`;
}
