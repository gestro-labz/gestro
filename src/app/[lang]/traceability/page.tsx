import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TraceabilityMatrixView } from "@/components/traceability/TraceabilityMatrixView";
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
    title: `${dict.nav.traceability} | ${dict.brand.name}`,
    description: dict.traceability.subtitle,
  };
}

async function DynamicTraceabilityLoader({
  lang,
  dict,
}: {
  lang: Locale;
  dict: Dictionary;
}) {
  const snapshot = await getSpaceportSnapshot();

  return (
    <TraceabilityMatrixView
      initialMissions={snapshot.missions}
      initialArtifacts={snapshot.artifacts}
      dict={dict}
      lang={lang}
      dataSource={snapshot.source}
      userEmail={snapshot.userEmail}
    />
  );
}

export default async function TraceabilityPage({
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
      <DynamicTraceabilityLoader lang={lang} dict={dict} />
    </Suspense>
  );
}
