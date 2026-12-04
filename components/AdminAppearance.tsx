"use client";

import { useCallback, useEffect, useState } from "react";
import {
  DEFAULT_SCHEDULE,
  THEMES,
  isThemeId,
  type ThemeId,
} from "@/lib/themes";

type ThemeSettings = {
  mode: "auto" | "manual";
  theme: ThemeId;
  base_theme: ThemeId;
  until: string | null;
  greeting_enabled: boolean;
  greeting_text: string | null;
  updated_at: string | null;
  updated_by: string | null;
};

type ThemeSchedule = {
  id: string | number;
  theme: string;
  start_date: string;
  end_date: string;
  greeting: string | null;
  created_by: string | null;
  created_at: string;
};

type AppearanceResponse = {
  settings: ThemeSettings;
  schedule: ThemeSchedule[];
  active: {
    id: ThemeId;
    label: string;
    reason: string;
    greeting: string | null;
  };
};

type SettingsDraft = {
  mode: "auto" | "manual";
  theme: ThemeId;
  base_theme: ThemeId;
  until: string;
  greeting_enabled: boolean;
  greeting_text: string;
};

type ScheduleDraft = {
  theme: ThemeId;
  start_date: string;
  end_date: string;
  greeting: string;
};

const EMPTY_SETTINGS: SettingsDraft = {
  mode: "auto",
  theme: "base",
  base_theme: "base",
  until: "",
  greeting_enabled: true,
  greeting_text: "",
};

const EMPTY_SCHEDULE: ScheduleDraft = {
  theme: "deepavali",
  start_date: "",
  end_date: "",
  greeting: "",
};

const BUILT_IN_LABELS: Record<string, string> = {
  "pongal:01-13": "Pongal",
  "tricolour:01-22": "Republic Day",
  "tricolour:08-10": "Independence Day",
  "christmas:12-01": "Christmas",
  "newyear:12-26": "New Year",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function readApiResponse<T>(response: Response): Promise<T> {
  let value: unknown;
  try {
    value = await response.json();
  } catch {
    throw new Error("The server returned an invalid response.");
  }

  if (!response.ok) {
    const message =
      isRecord(value) && typeof value.error === "string"
        ? value.error
        : "The request could not be completed.";
    throw new Error(message);
  }

  return value as T;
}

async function fetchAppearance(): Promise<AppearanceResponse> {
  const response = await fetch("/api/admin/theme", { cache: "no-store" });
  return readApiResponse<AppearanceResponse>(response);
}

function displayDate(value: string): string {
  if (/^\d{2}-\d{2}$/.test(value)) {
    const [month, day] = value.split("-").map(Number);
    return new Date(Date.UTC(2024, month - 1, day)).toLocaleDateString(
      "en-IN",
      { day: "numeric", month: "short", timeZone: "UTC" }
    );
  }

  return new Date(`${value}T00:00:00.000Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function dateTime(value: string | null): string {
  if (!value) return "Not updated yet";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Not updated yet";
  return parsed.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });
}

function themeLabel(themeId: string): string {
  return THEMES.find(({ id }) => id === themeId)?.label ?? themeId;
}

export default function AdminAppearance() {
  const [settings, setSettings] = useState<SettingsDraft>(EMPTY_SETTINGS);
  const [savedSettings, setSavedSettings] = useState<ThemeSettings | null>(null);
  const [schedule, setSchedule] = useState<ThemeSchedule[]>([]);
  const [active, setActive] = useState<AppearanceResponse["active"] | null>(
    null
  );
  const [scheduleDraft, setScheduleDraft] =
    useState<ScheduleDraft>(EMPTY_SCHEDULE);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const applyAppearance = useCallback((data: AppearanceResponse) => {
    setSavedSettings(data.settings);
    setSettings({
      mode: data.settings.mode,
      theme: data.settings.theme,
      base_theme: data.settings.base_theme,
      until: data.settings.until ?? "",
      greeting_enabled: data.settings.greeting_enabled,
      greeting_text: data.settings.greeting_text ?? "",
    });
    setSchedule(data.schedule);
    setActive(data.active);
  }, []);

  const reloadAppearance = useCallback(async () => {
    const data = await fetchAppearance();
    applyAppearance(data);
  }, [applyAppearance]);

  useEffect(() => {
    let activeEffect = true;
    fetchAppearance()
      .then((data) => {
        if (activeEffect) applyAppearance(data);
      })
      .catch((loadError: unknown) => {
        if (activeEffect) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load appearance settings."
          );
        }
      })
      .finally(() => {
        if (activeEffect) setLoading(false);
      });

    return () => {
      activeEffect = false;
    };
  }, [applyAppearance]);

  function showRefreshError() {
    void reloadAppearance().catch(() => {
      setError("Saved successfully, but the latest theme status could not be loaded.");
    });
  }

  async function saveSettings() {
    setError("");
    setSuccess("");

    if (
      savedSettings?.mode === "manual" &&
      savedSettings.until === null &&
      (settings.mode !== savedSettings.mode ||
        settings.theme !== savedSettings.theme) &&
      !window.confirm(
        `The current manual theme (${themeLabel(savedSettings.theme)}) has no end date. Replace it?`
      )
    ) {
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/admin/theme", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settings,
          until: settings.until || null,
          greeting_text: settings.greeting_text,
        }),
      });
      await readApiResponse<{ success: true }>(response);
      setSuccess("Appearance saved and published.");
      showRefreshError();
    } catch (saveError: unknown) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to save appearance settings."
      );
    } finally {
      setSaving(false);
    }
  }

  function previewTheme() {
    const themeToPreview =
      settings.mode === "manual" ? settings.theme : settings.base_theme;
    window.open(
      `/?theme=${encodeURIComponent(themeToPreview)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  function editSchedule(item: ThemeSchedule) {
    if (!isThemeId(item.theme)) {
      setError("This schedule entry has an unknown theme and cannot be edited.");
      return;
    }
    setError("");
    setSuccess("");
    setEditingId(String(item.id));
    setScheduleDraft({
      theme: item.theme,
      start_date: item.start_date,
      end_date: item.end_date,
      greeting: item.greeting ?? "",
    });
  }

  async function saveSchedule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setScheduleSaving(true);

    try {
      const endpoint = editingId
        ? `/api/admin/theme/schedule/${encodeURIComponent(editingId)}`
        : "/api/admin/theme/schedule";
      const response = await fetch(endpoint, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(scheduleDraft),
      });
      await readApiResponse<{ success: true; schedule: ThemeSchedule }>(
        response
      );
      setScheduleDraft(EMPTY_SCHEDULE);
      setEditingId(null);
      setSuccess(editingId ? "Schedule entry updated." : "Schedule entry added.");
      showRefreshError();
    } catch (saveError: unknown) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to save the schedule entry."
      );
    } finally {
      setScheduleSaving(false);
    }
  }

  async function deleteSchedule(item: ThemeSchedule) {
    if (!window.confirm(`Remove the ${themeLabel(item.theme)} schedule entry?`)) {
      return;
    }

    setError("");
    setSuccess("");
    setScheduleSaving(true);
    try {
      const response = await fetch(
        `/api/admin/theme/schedule/${encodeURIComponent(String(item.id))}`,
        { method: "DELETE" }
      );
      await readApiResponse<{ success: true }>(response);
      if (editingId === String(item.id)) {
        setEditingId(null);
        setScheduleDraft(EMPTY_SCHEDULE);
      }
      setSuccess("Schedule entry removed.");
      showRefreshError();
    } catch (deleteError: unknown) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Unable to remove the schedule entry."
      );
    } finally {
      setScheduleSaving(false);
    }
  }

  const selectedTheme = THEMES.find(({ id }) => id === settings.theme);
  const greetingPlaceholder =
    selectedTheme?.greeting ?? "This theme has no default greeting.";

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <h1 className="text-2xl font-bold text-slate-900">Appearance</h1>
        <p className="text-sm text-slate-600">Loading theme settings…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Appearance</h1>
        <p className="mt-1 text-sm text-slate-600">
          Choose how the public site looks and schedule seasonal themes.
        </p>
      </header>

      {error && (
        <p
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}
      {success && (
        <p
          className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
          role="status"
        >
          {success}
        </p>
      )}

      {active && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <p className="font-semibold text-slate-900">
            Live now: {active.label} ({active.reason})
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Last updated by {savedSettings?.updated_by ?? "No author recorded"}{" "}
            · {dateTime(savedSettings?.updated_at ?? null)}
          </p>
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold text-slate-900">Mode</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {[
            {
              id: "auto" as const,
              title: "Automatic",
              description: "The date schedule decides which theme is active.",
            },
            {
              id: "manual" as const,
              title: "Manual",
              description: "I choose the theme shown on the public site.",
            },
          ].map((option) => (
            <label
              key={option.id}
              className={`flex cursor-pointer gap-3 rounded-lg border p-4 ${
                settings.mode === option.id
                  ? "border-indigo-600 bg-indigo-50"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="theme-mode"
                value={option.id}
                checked={settings.mode === option.id}
                onChange={() =>
                  setSettings((current) => ({ ...current, mode: option.id }))
                }
                className="mt-1 accent-indigo-700"
              />
              <span>
                <span className="block font-medium text-slate-900">
                  {option.title}
                </span>
                <span className="mt-1 block text-sm text-slate-600">
                  {option.description}
                </span>
              </span>
            </label>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold text-slate-900">Year-round look</h2>
        <p className="mt-1 text-sm text-slate-600">
          This is the site’s look when no festival theme is active.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {THEMES.filter((theme) => theme.group === "yearround").map((theme) => (
            <button
              key={theme.id}
              type="button"
              aria-pressed={settings.base_theme === theme.id}
              onClick={() =>
                setSettings((current) => ({
                  ...current,
                  base_theme: theme.id,
                }))
              }
              className={`rounded-lg border p-3 text-left ${
                settings.base_theme === theme.id
                  ? "border-indigo-600 ring-2 ring-indigo-100"
                  : "border-slate-200 hover:border-slate-400"
              }`}
            >
              <span className="font-medium text-slate-900">{theme.label}</span>
              <span className="mt-3 flex h-7 overflow-hidden rounded">
                {[theme.tokens.brand, theme.tokens.brandDark, theme.tokens.brandSoft, theme.tokens.accent].map(
                  (color, index) => (
                    <span
                      key={index}
                      className="flex-1"
                      style={{ backgroundColor: color }}
                    />
                  )
                )}
              </span>
            </button>
          ))}
        </div>
      </section>

      {settings.mode === "manual" && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-slate-900">
            Festival theme
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Select a theme to preview and publish manually.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {THEMES.map((theme) => (
              <button
                key={theme.id}
                type="button"
                aria-pressed={settings.theme === theme.id}
                onClick={() =>
                  setSettings((current) => ({
                    ...current,
                    theme: theme.id,
                  }))
                }
                className={`overflow-hidden rounded-lg border text-left ${
                  settings.theme === theme.id
                    ? "border-indigo-600 ring-2 ring-indigo-100"
                    : "border-slate-200 hover:border-slate-400"
                }`}
              >
                <span className="block p-3">
                  <span className="font-medium text-slate-900">
                    {theme.label}
                  </span>
                  <span className="mt-2 flex h-5 overflow-hidden rounded">
                    {[
                      theme.tokens.brand,
                      theme.tokens.brandDark,
                      theme.tokens.brandSoft,
                      theme.tokens.accent,
                    ].map((color, index) => (
                      <span
                        key={index}
                        className="flex-1"
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </span>
                </span>
                <span
                  className="block border-t p-3"
                  style={{
                    backgroundColor: theme.tokens.surface,
                    color: theme.tokens.ink,
                    borderColor: theme.tokens.brandSoft,
                  }}
                >
                  <span
                    className="block rounded px-2 py-1 text-xs font-semibold"
                    style={{
                      backgroundColor: theme.tokens.brandDark,
                      color: theme.tokens.brandSoft,
                    }}
                  >
                    NH Enterprises
                  </span>
                  <span className="mt-2 flex items-center gap-2">
                    <span
                      className="rounded px-2 py-1 text-xs font-semibold"
                      style={{
                        backgroundColor: theme.tokens.brand,
                        color: theme.tokens.onBrand,
                      }}
                    >
                      Button
                    </span>
                    <span
                      className="rounded-full px-2 py-1 text-xs font-semibold"
                      style={{
                        backgroundColor: theme.tokens.accent,
                        color: theme.tokens.onAccent,
                      }}
                    >
                      Badge
                    </span>
                  </span>
                </span>
              </button>
            ))}
          </div>
          <div className="mt-5 max-w-xs">
            <label
              htmlFor="theme-until"
              className="block text-sm font-medium text-slate-800"
            >
              Use until
            </label>
            <input
              id="theme-until"
              type="date"
              value={settings.until}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  until: event.target.value,
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            <p className="mt-1 text-xs text-slate-500">
              After this date the site returns to Automatic
            </p>
          </div>
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold text-slate-900">Greeting bar</h2>
        <div className="mt-3 flex items-center justify-between gap-4">
          <div>
            <p className="font-medium text-slate-900">Show the greeting</p>
            <p className="text-sm text-slate-600">
              Displays beneath the site header for active non-base themes.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.greeting_enabled}
            aria-label="Enable greeting bar"
            onClick={() =>
              setSettings((current) => ({
                ...current,
                greeting_enabled: !current.greeting_enabled,
              }))
            }
            className={`relative h-7 w-12 shrink-0 rounded-full ${
              settings.greeting_enabled ? "bg-indigo-700" : "bg-slate-300"
            }`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-transform ${
                settings.greeting_enabled ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>
        <label
          htmlFor="theme-greeting"
          className="mt-4 block text-sm font-medium text-slate-800"
        >
          Greeting text
        </label>
        <input
          id="theme-greeting"
          type="text"
          maxLength={120}
          value={settings.greeting_text}
          placeholder={greetingPlaceholder}
          onChange={(event) =>
            setSettings((current) => ({
              ...current,
              greeting_text: event.target.value,
            }))
          }
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
        />
        <p className="mt-1 text-right text-xs text-slate-500">
          {Array.from(settings.greeting_text).length}/120
        </p>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold text-slate-900">Schedule</h2>
        <p className="mt-1 text-sm text-slate-600">
          Custom date ranges take precedence over the built-in yearly dates.
        </p>

        <form
          onSubmit={(event) => void saveSchedule(event)}
          className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4"
        >
          <h3 className="font-medium text-slate-900">
            {editingId ? "Edit date range" : "Add a custom date range"}
          </h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-sm text-slate-700">
              Theme
              <select
                required
                value={scheduleDraft.theme}
                onChange={(event) => {
                  const themeId = event.target.value;
                  if (isThemeId(themeId)) {
                    setScheduleDraft((current) => ({
                      ...current,
                      theme: themeId,
                    }));
                  }
                }}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              >
                {THEMES.map((theme) => (
                  <option key={theme.id} value={theme.id}>
                    {theme.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm text-slate-700">
              Start date
              <input
                required
                type="date"
                value={scheduleDraft.start_date}
                onChange={(event) =>
                  setScheduleDraft((current) => ({
                    ...current,
                    start_date: event.target.value,
                  }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              />
            </label>
            <label className="text-sm text-slate-700">
              End date
              <input
                required
                type="date"
                value={scheduleDraft.end_date}
                onChange={(event) =>
                  setScheduleDraft((current) => ({
                    ...current,
                    end_date: event.target.value,
                  }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              />
            </label>
            <label className="text-sm text-slate-700">
              Greeting (optional)
              <input
                type="text"
                value={scheduleDraft.greeting}
                onChange={(event) =>
                  setScheduleDraft((current) => ({
                    ...current,
                    greeting: event.target.value,
                  }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={scheduleSaving}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60"
            >
              {scheduleSaving
                ? "Saving…"
                : editingId
                  ? "Update range"
                  : "Add range"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setScheduleDraft(EMPTY_SCHEDULE);
                }}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>

        <h3 className="mt-6 font-semibold text-slate-900">Custom dates</h3>
        {schedule.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">
            No custom date ranges have been added.
          </p>
        ) : (
          <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[680px] divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-medium">Theme</th>
                  <th className="px-3 py-2 font-medium">Start</th>
                  <th className="px-3 py-2 font-medium">End</th>
                  <th className="px-3 py-2 font-medium">Greeting</th>
                  <th className="px-3 py-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {schedule.map((item) => (
                  <tr key={String(item.id)}>
                    <td className="px-3 py-3 text-slate-900">
                      {themeLabel(item.theme)}
                    </td>
                    <td className="px-3 py-3 text-slate-700">
                      {displayDate(item.start_date)}
                    </td>
                    <td className="px-3 py-3 text-slate-700">
                      {displayDate(item.end_date)}
                    </td>
                    <td className="max-w-56 truncate px-3 py-3 text-slate-700">
                      {item.greeting || "Theme default"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <button
                        type="button"
                        onClick={() => editSchedule(item)}
                        className="mr-3 font-semibold text-indigo-800 underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={scheduleSaving}
                        onClick={() => void deleteSchedule(item)}
                        className="font-semibold text-red-700 underline disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h3 className="mt-6 font-semibold text-slate-900">
          Built-in yearly dates
        </h3>
        <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[480px] divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2 font-medium">Festival</th>
                <th className="px-3 py-2 font-medium">Theme</th>
                <th className="px-3 py-2 font-medium">Start</th>
                <th className="px-3 py-2 font-medium">End</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {DEFAULT_SCHEDULE.map((item) => (
                <tr key={`${item.theme}-${item.start}`}>
                  <td className="px-3 py-2 text-slate-900">
                    {BUILT_IN_LABELS[`${item.theme}:${item.start}`]}
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    {themeLabel(item.theme)}
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    {displayDate(item.start)}
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    {displayDate(item.end)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-slate-600">
          Use custom schedule dates for moon-calendar festivals (Deepavali,
          Navaratri, Holi, Eid) by adding dates each year.
        </p>
      </section>

      <div className="flex flex-col-reverse gap-3 border-t border-slate-300 pt-5 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={previewTheme}
          className="rounded-lg border border-slate-400 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          Preview on site
        </button>
        <button
          type="button"
          onClick={() => void saveSettings()}
          disabled={saving}
          className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save and publish"}
        </button>
      </div>
    </div>
  );
}
