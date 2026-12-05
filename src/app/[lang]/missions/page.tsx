import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PortfolioOverview } from "@/components/portfolio/PortfolioOverview";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/get-dictionary";
import { getSpaceportSnapshot } from "@/infrastructure/dal/mission-dal";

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
    title: `${dict.nav.portfolio} | ${dict.brand.name}`,
    description: dict.portfolio.subtitle,
  };
}

async function DynamicPortfolioLoader({
  lang,
  dict,
}: {
  lang: Locale;
  dict: Dictionary;
}) {
  const snapshot = await getSpaceportSnapshot();

  return (
    <PortfolioOverview
      initialMissions={snapshot.missions}
      dict={dict}
      lang={lang}
      dataSource={snapshot.source}
      userEmail={snapshot.userEmail}
      spaceportId={snapshot.spaceportId}
      initialCrew={snapshot.crew}
    />
  );
}

export default async function SpaceportPortfolioPage({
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
        <div className="mx-auto max-w-7xl px-4 py-12 text-center text-sm text-text-secondary">
          {dict.missionControl.loadingTelemetry}
        </div>
      }
    >
      <DynamicPortfolioLoader lang={lang} dict={dict} />
    </Suspense>
  );
}
