"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { THEMES } from "@/lib/themes";

type ActiveTheme = {
  theme: string;
  greeting: string | null;
};

declare global {
  interface Window {
    __NH_THEME?: ActiveTheme;
  }
}

function isAdminPath(pathname: string | null): boolean {
  return pathname === "/admin" || pathname?.startsWith("/admin/") === true;
}

export function ThemeRibbon() {
  const pathname = usePathname();
  const [themeId, setThemeId] = useState<string | null>(null);

  useEffect(() => {
    setThemeId(window.__NH_THEME?.theme ?? null);
  }, []);

  if (isAdminPath(pathname) || !themeId) {
    return null;
  }

  const theme = THEMES.find((item) => item.id === themeId);
  if (!theme || theme.group !== "festive") {
    return null;
  }

  return (
    <div className="flex h-1 w-full" aria-hidden="true">
      {theme.strip.map((color, index) => (
        <span
          key={`${color}-${index}`}
          className="h-full flex-1"
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
  );
}

export function ThemeGreeting() {
  const pathname = usePathname();
  const [activeGreeting, setActiveGreeting] = useState<{
    theme: string;
    greeting: string;
  } | null>(null);

  useEffect(() => {
    if (isAdminPath(pathname)) {
      setActiveGreeting(null);
      return;
    }

    const activeTheme = window.__NH_THEME;
    if (!activeTheme || activeTheme.theme === "base" || !activeTheme.greeting) {
      setActiveGreeting(null);
      return;
    }

    const storageKey = `nh-theme-greeting-dismissed:${activeTheme.theme}`;
    try {
      if (sessionStorage.getItem(storageKey) === "true") {
        setActiveGreeting(null);
        return;
      }
    } catch {
      // Storage may be unavailable in restricted browser contexts.
    }

    setActiveGreeting({
      theme: activeTheme.theme,
      greeting: activeTheme.greeting,
    });
  }, [pathname]);

  if (!activeGreeting || isAdminPath(pathname)) {
    return null;
  }

  const greetingToDismiss = activeGreeting;

  function dismiss() {
    try {
      sessionStorage.setItem(
        `nh-theme-greeting-dismissed:${greetingToDismiss.theme}`,
        "true"
      );
    } catch {
      // The greeting can still be dismissed for the current page.
    }
    setActiveGreeting(null);
  }

  return (
    <div
      className="relative flex items-center justify-center bg-accent px-10 py-2 text-center text-sm text-on-accent"
      aria-live="polite"
    >
      <span>{greetingToDismiss.greeting}</span>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss festival greeting"
        className="absolute right-3 top-1/2 -translate-y-1/2 rounded px-1 text-lg leading-none"
      >
        ×
      </button>
    </div>
  );
}
