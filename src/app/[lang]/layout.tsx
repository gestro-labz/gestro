import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Rocket } from "lucide-react";
import type { ReactNode } from "react";
import { LocaleSwitcher } from "@/components/ui/LocaleSwitcher";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { hasLocale, SUPPORTED_LOCALES } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import "../globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) {
    return {};
  }
  const dict = await getDictionary(lang);
  return {
    title: `${dict.brand.name} — ${dict.brand.slogan}`,
    description: dict.landing.subtitle,
  };
}

export default async function LocaleRootLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;

  if (!hasLocale(lang)) {
    notFound();
  }

  const dict = await getDictionary(lang);

  return (
    <html
      lang={lang}
      data-theme="dark"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-surface-canvas text-text-primary">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent-orbital focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-orbital-fg"
        >
          {dict.nav.skipToContent}
        </a>

        <header className="sticky top-0 z-40 border-b border-border-subtle bg-surface-canvas/90 backdrop-blur">
          <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-6">
              <Link
                href={`/${lang}`}
                className="inline-flex items-center gap-2.5 text-base font-bold tracking-tight text-text-primary"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent-orbital text-accent-orbital-fg">
                  <Rocket className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>{dict.brand.name}</span>
              </Link>

              <nav aria-label={dict.brand.name} className="flex items-center gap-2">
                <Link
                  href={`/${lang}`}
                  className="rounded-lg px-3 py-1.5 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-elevated hover:text-text-primary"
                >
                  {dict.nav.launchpad}
                </Link>
                <Link
                  href={`/${lang}/missions`}
                  className="rounded-lg px-3 py-1.5 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-elevated hover:text-text-primary"
                >
                  {dict.nav.portfolio}
                </Link>
                <Link
                  href={`/${lang}/mission-control`}
                  className="rounded-lg px-3 py-1.5 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-elevated hover:text-text-primary"
                >
                  {dict.nav.missionControl}
                </Link>
                <Link
                  href={`/${lang}/traceability`}
                  className="rounded-lg px-3 py-1.5 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-elevated hover:text-text-primary"
                >
                  {dict.nav.traceability}
                </Link>
                <Link
                  href={`/${lang}/auth`}
                  className="rounded-lg px-3 py-1.5 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-elevated hover:text-text-primary"
                >
                  {dict.nav.auth}
                </Link>
              </nav>
            </div>

            <div className="flex items-center gap-2.5">
              <LocaleSwitcher
                currentLocale={lang}
                label={dict.nav.localeLabel}
                labels={{
                  "en-US": dict.nav.switchToEnglish,
                  "pt-BR": dict.nav.switchToPortuguese,
                }}
              />
              <ThemeToggle
                darkLabel={dict.nav.themeToDark}
                lightLabel={dict.nav.themeToLight}
                ariaLabel={dict.nav.toggleThemeLabel}
              />
            </div>
          </div>
        </header>

        <main id="main-content" className="flex-1">
          {children}
        </main>

        <footer className="border-t border-border-subtle bg-surface-panel/60">
          <div className="mx-auto flex w-full max-w-7xl flex-col justify-between gap-2 px-4 py-6 text-xs text-text-secondary sm:flex-row sm:items-center sm:px-6 lg:px-8">
            <p>{dict.footer.tagline}</p>
            <p className="font-mono">{dict.footer.standards}</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
