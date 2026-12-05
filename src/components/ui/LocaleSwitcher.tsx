"use client";

import { Languages } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import {
  LOCALE_COOKIE,
  SUPPORTED_LOCALES,
  type Locale,
} from "@/i18n/config";

interface LocaleSwitcherProps {
  currentLocale: Locale;
  label: string;
  labels: Record<Locale, string>;
}

function persistLocaleCookie(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}

export function LocaleSwitcher({
  currentLocale,
  label,
  labels,
}: LocaleSwitcherProps) {
  const pathname = usePathname();
  const router = useRouter();

  function switchLocale(nextLocale: Locale) {
    if (nextLocale === currentLocale) return;

    persistLocaleCookie(nextLocale);

    const segments = pathname.split("/").filter(Boolean);
    if (
      segments.length > 0 &&
      (SUPPORTED_LOCALES as readonly string[]).includes(segments[0])
    ) {
      segments[0] = nextLocale;
    } else {
      segments.unshift(nextLocale);
    }

    router.push(`/${segments.join("/")}`);
  }

  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-subtle bg-surface-panel p-1"
    >
      <Languages
        className="ml-1.5 mr-0.5 h-3.5 w-3.5 text-text-secondary"
        aria-hidden="true"
      />
      {SUPPORTED_LOCALES.map((locale) => {
        const isActive = locale === currentLocale;
        return (
          <button
            key={locale}
            type="button"
            onClick={() => switchLocale(locale)}
            aria-pressed={isActive}
            className={`min-h-7 rounded-md px-2.5 font-mono text-xs font-medium transition-colors duration-150 ${
              isActive
                ? "bg-accent-orbital text-accent-orbital-fg"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            {labels[locale]}
          </button>
        );
      })}
    </div>
  );
}
