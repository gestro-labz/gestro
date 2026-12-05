import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AuthPanel } from "@/components/auth/AuthPanel";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/get-dictionary";
import { getSpaceportSnapshot } from "@/infrastructure/dal/mission-dal";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return {
    title: `${dict.nav.auth} | ${dict.brand.name}`,
    description: dict.auth.subtitle,
  };
}

async function DynamicAuthLoader({
  lang,
  dict,
}: {
  lang: Locale;
  dict: Dictionary;
}) {
  const snapshot = await getSpaceportSnapshot();
  const showLocalDemoHelper = process.env.NODE_ENV === "development";

  return (
    <AuthPanel
      lang={lang}
      dict={dict}
      signedInEmail={snapshot.userEmail}
      showLocalDemoHelper={showLocalDemoHelper}
    />
  );
}

export default async function AuthPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;

  if (!hasLocale(lang)) {
    notFound();
  }

  const dict = await getDictionary(lang);

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-xl px-4 py-12 text-center text-sm text-text-secondary">
          {dict.missionControl.loadingTelemetry}
        </div>
      }
    >
      <DynamicAuthLoader lang={lang} dict={dict} />
    </Suspense>
  );
}
