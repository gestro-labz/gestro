"use client";

import { KeyRound, LogOut, Rocket, ShieldCheck, UserPlus } from "lucide-react";
import { useState, useTransition } from "react";
import {
  signInAction,
  signOutAction,
  signUpAction,
  type AuthActionResult,
} from "@/app/[lang]/auth/actions";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { CommandButton, CommandLink } from "../ui/CommandButton";

interface AuthPanelProps {
  lang: Locale;
  dict: Dictionary;
  signedInEmail: string | null;
  showLocalDemoHelper: boolean;
}

export function AuthPanel({
  lang,
  dict,
  signedInEmail,
  showLocalDemoHelper,
}: AuthPanelProps) {
  const a = dict.auth;
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [spaceportName, setSpaceportName] = useState("");
  const [callsign, setCallsign] = useState("Commander-01");
  const [errorKey, setErrorKey] = useState<AuthActionResult["errorKey"]>();
  const [isPending, startTransition] = useTransition();

  function handleFillLocalCommander() {
    setMode("signin");
    setEmail("commander@gestro.local");
    setPassword("GestroLaunch!2026");
    setErrorKey(undefined);
  }

  function handleSubmit(formData: FormData) {
    setErrorKey(undefined);
    startTransition(async () => {
      const result =
        mode === "signin"
          ? await signInAction(lang, formData)
          : await signUpAction(lang, formData);

      if (result?.errorKey) {
        setErrorKey(result.errorKey);
      }
    });
  }

  function handleSignOut() {
    startTransition(async () => {
      await signOutAction(lang);
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-12 sm:px-6">
      <section className="flex flex-col gap-5 rounded-3xl border border-border-subtle bg-surface-panel p-8">
        <div className="flex flex-col gap-2">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-accent-orbital/40 bg-accent-orbital/10 px-3 py-1 font-mono text-xs font-medium text-accent-orbital">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{a.eyebrow}</span>
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">
            {a.title}
          </h1>
          <p className="text-sm leading-relaxed text-text-secondary">
            {a.subtitle}
          </p>
        </div>

        {signedInEmail ? (
          <div className="flex flex-col gap-4 rounded-2xl border border-telemetry-go/40 bg-telemetry-go/10 p-5">
            <div className="flex flex-col gap-1">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-telemetry-go">
                {a.alreadySignedIn}
              </span>
              <p className="text-sm text-text-primary">
                {a.signedInAs}{" "}
                <strong className="font-mono">{signedInEmail}</strong>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <CommandLink href={`/${lang}/mission-control`} variant="primary">
                <Rocket className="h-4 w-4" aria-hidden="true" />
                <span>{a.goToControl}</span>
              </CommandLink>
              <CommandButton
                variant="secondary"
                disabled={isPending}
                onClick={handleSignOut}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{a.signOutButton}</span>
              </CommandButton>
            </div>
          </div>
        ) : (
          <>
            <div
              role="tablist"
              aria-label={a.title}
              className="grid grid-cols-2 gap-1.5 rounded-xl border border-border-subtle bg-surface-canvas p-1.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signin"}
                onClick={() => {
                  setMode("signin");
                  setErrorKey(undefined);
                }}
                className={`inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors ${
                  mode === "signin"
                    ? "bg-accent-orbital text-accent-orbital-fg"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>{a.signInTab}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                onClick={() => {
                  setMode("signup");
                  setErrorKey(undefined);
                }}
                className={`inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors ${
                  mode === "signup"
                    ? "bg-accent-orbital text-accent-orbital-fg"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>{a.signUpTab}</span>
              </button>
            </div>

            {showLocalDemoHelper && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-canvas px-4 py-3 text-xs">
                <div className="flex flex-col gap-0.5">
                  <span className="font-medium text-text-secondary">
                    {a.demoHelperHint}
                  </span>
                  <span className="font-mono text-text-primary">
                    commander@gestro.local
                  </span>
                </div>
                <CommandButton
                  variant="secondary"
                  onClick={handleFillLocalCommander}
                >
                  {a.demoQuickFill}
                </CommandButton>
              </div>
            )}

            {errorKey && (
              <div
                role="alert"
                className="rounded-xl border border-telemetry-scrub/50 bg-telemetry-scrub/10 px-4 py-3 text-xs text-telemetry-scrub"
              >
                {a.errors[errorKey]}
              </div>
            )}

            <form action={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="auth-email"
                  className="text-xs font-medium text-text-secondary"
                >
                  {a.emailLabel}
                </label>
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={a.emailPlaceholder}
                  className="min-h-10 rounded-lg border border-border-subtle bg-surface-canvas px-3 text-sm text-text-primary placeholder:text-text-secondary/60"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="auth-password"
                  className="text-xs font-medium text-text-secondary"
                >
                  {a.passwordLabel}
                </label>
                <input
                  id="auth-password"
                  name="password"
                  type="password"
                  autoComplete={
                    mode === "signin" ? "current-password" : "new-password"
                  }
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-10 rounded-lg border border-border-subtle bg-surface-canvas px-3 text-sm text-text-primary"
                />
              </div>

              {mode === "signup" && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="auth-spaceport"
                      className="text-xs font-medium text-text-secondary"
                    >
                      {a.spaceportNameLabel}
                    </label>
                    <input
                      id="auth-spaceport"
                      name="spaceportName"
                      type="text"
                      required
                      value={spaceportName}
                      onChange={(e) => setSpaceportName(e.target.value)}
                      placeholder={a.spaceportNamePlaceholder}
                      className="min-h-10 rounded-lg border border-border-subtle bg-surface-canvas px-3 text-sm text-text-primary placeholder:text-text-secondary/60"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="auth-callsign"
                      className="text-xs font-medium text-text-secondary"
                    >
                      {a.callsignLabel}
                    </label>
                    <input
                      id="auth-callsign"
                      name="callsign"
                      type="text"
                      required
                      value={callsign}
                      onChange={(e) => setCallsign(e.target.value)}
                      placeholder={a.callsignPlaceholder}
                      className="min-h-10 rounded-lg border border-border-subtle bg-surface-canvas px-3 font-mono text-sm text-text-primary placeholder:text-text-secondary/60"
                    />
                  </div>
                </>
              )}

              <CommandButton
                type="submit"
                variant="primary"
                disabled={isPending}
                className="mt-2 w-full"
              >
                <Rocket className="h-4 w-4" aria-hidden="true" />
                <span>
                  {mode === "signin" ? a.signInButton : a.signUpButton}
                </span>
              </CommandButton>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
