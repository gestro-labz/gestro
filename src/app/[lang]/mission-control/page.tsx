import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MissionControlWorkbench } from "@/components/mission-control/MissionControlWorkbench";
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
    title: `${dict.nav.missionControl} | ${dict.brand.name}`,
    description: dict.missionControl.modeBanner,
  };
}

async function DynamicMissionLoader({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Dictionary;
  searchParams: Promise<{ mission?: string }>;
}) {
  const [snapshot, resolvedSearch] = await Promise.all([
    getSpaceportSnapshot(),
    searchParams,
  ]);

  return (
    <MissionControlWorkbench
      initialMissions={snapshot.missions}
      dict={dict}
      lang={lang}
      dataSource={snapshot.source}
      userEmail={snapshot.userEmail}
      spaceportId={snapshot.spaceportId}
      initialCrew={snapshot.crew}
      initialAuditEvents={snapshot.auditEvents}
      initialWebhooks={snapshot.webhooks}
      initialWebhookDeliveries={snapshot.webhookDeliveries}
      initialArtifacts={snapshot.artifacts}
      initialSelectedMissionId={resolvedSearch.mission}
    />
  );
}

export default async function MissionControlPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ mission?: string }>;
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
      <DynamicMissionLoader
        lang={lang}
        dict={dict}
        searchParams={searchParams}
      />
    </Suspense>
  );
}
