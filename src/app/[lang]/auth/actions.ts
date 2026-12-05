"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hasLocale } from "@/i18n/config";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";

const SignInSchema = z.object({
  email: z.string().trim().email("invalidEmail"),
  password: z.string().min(6, "invalidPassword"),
});

const SignUpSchema = z.object({
  email: z.string().trim().email("invalidEmail"),
  password: z.string().min(8, "passwordTooShort"),
  spaceportName: z.string().trim().min(3, "spaceportNameLength").max(60, "spaceportNameLength"),
  callsign: z.string().trim().min(2, "callsignLength").max(30, "callsignLength"),
});

export type AuthActionResult = {
  errorKey?:
    | "supabaseUnavailable"
    | "invalidEmail"
    | "invalidPassword"
    | "passwordTooShort"
    | "spaceportNameLength"
    | "callsignLength"
    | "invalidCredentials"
    | "signUpFailed";
};

function toSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "spaceport"}-${suffix}`;
}

export async function signInAction(
  lang: string,
  formData: FormData
): Promise<AuthActionResult> {
  const locale = hasLocale(lang) ? lang : "en-US";
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { errorKey: "supabaseUnavailable" };
  }

  const parsed = SignInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      errorKey: parsed.error.issues[0]?.message as AuthActionResult["errorKey"],
    };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { errorKey: "invalidCredentials" };
  }

  revalidatePath(`/${locale}/missions`);
  revalidatePath(`/${locale}/mission-control`);
  redirect(`/${locale}/mission-control`);
}

export async function signUpAction(
  lang: string,
  formData: FormData
): Promise<AuthActionResult> {
  const locale = hasLocale(lang) ? lang : "en-US";
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { errorKey: "supabaseUnavailable" };
  }

  const parsed = SignUpSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    spaceportName: formData.get("spaceportName"),
    callsign: formData.get("callsign"),
  });

  if (!parsed.success) {
    return {
      errorKey: parsed.error.issues[0]?.message as AuthActionResult["errorKey"],
    };
  }

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        callsign: parsed.data.callsign,
      },
    },
  });

  if (error || !data.user) {
    return { errorKey: "signUpFailed" };
  }

  if (data.session) {
    await supabase.rpc("bootstrap_user_spaceport", {
      spaceport_name: parsed.data.spaceportName,
      spaceport_slug: toSlug(parsed.data.spaceportName),
      user_callsign: parsed.data.callsign,
    });
  }

  revalidatePath(`/${locale}/missions`);
  revalidatePath(`/${locale}/mission-control`);
  redirect(`/${locale}/mission-control`);
}

export async function signOutAction(lang: string): Promise<void> {
  const locale = hasLocale(lang) ? lang : "en-US";
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  revalidatePath(`/${locale}/missions`);
  revalidatePath(`/${locale}/mission-control`);
  redirect(`/${locale}/auth`);
}
