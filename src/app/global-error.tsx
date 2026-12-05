"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en-US">
      <body className="flex min-h-screen flex-col items-center justify-center bg-[#0b1020] p-6 text-[#f1f5ff]">
        <main className="flex max-w-md flex-col items-center gap-4 rounded-2xl border border-[#253359] bg-[#121a2f] p-8 text-center">
          <h1 className="text-xl font-bold">Mission Control Telemetry Error</h1>
          <p className="text-sm text-[#a5b4d4]">
            An unexpected runtime exception occurred. You can retry loading the
            launchpad safely.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-lg bg-[#38bdf8] px-4 py-2 text-sm font-semibold text-[#061322]"
          >
            Retry Launch
          </button>
        </main>
      </body>
    </html>
  );
}
