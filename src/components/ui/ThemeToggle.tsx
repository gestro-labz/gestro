"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

interface ThemeToggleProps {
  darkLabel: string;
  lightLabel: string;
  ariaLabel: string;
}

type ThemeMode = "dark" | "light";

const THEME_STORAGE_KEY = "gestro-theme";
const THEME_CHANGE_EVENT = "gestro-theme-change";

function subscribeTheme(callback: () => void) {
  window.addEventListener(THEME_CHANGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getClientThemeSnapshot(): ThemeMode {
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  const resolved: ThemeMode = stored === "light" ? "light" : "dark";
  if (document.documentElement.dataset.theme !== resolved) {
    document.documentElement.dataset.theme = resolved;
  }
  return resolved;
}

function getServerThemeSnapshot(): ThemeMode {
  return "dark";
}

export function ThemeToggle({
  darkLabel,
  lightLabel,
  ariaLabel,
}: ThemeToggleProps) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getClientThemeSnapshot,
    getServerThemeSnapshot
  );

  function toggleTheme() {
    const next: ThemeMode = theme === "dark" ? "light" : "dark";
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
    document.documentElement.dataset.theme = next;
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }

  const isLight = theme === "light";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={ariaLabel}
      aria-pressed={isLight}
      className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border-subtle bg-surface-panel px-3 py-1.5 text-xs font-medium text-text-primary transition-colors duration-150 hover:border-accent-orbital/60"
    >
      {isLight ? (
        <Sun className="h-3.5 w-3.5 text-telemetry-caution" aria-hidden="true" />
      ) : (
        <Moon className="h-3.5 w-3.5 text-accent-orbital" aria-hidden="true" />
      )}
      <span className="hidden sm:inline">
        {isLight ? lightLabel : darkLabel}
      </span>
    </button>
  );
}
