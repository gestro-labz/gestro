import "server-only";
import type { Locale } from "./config";
import type enUS from "./dictionaries/en-US.json";

export type Dictionary = typeof enUS;

const dictionaries: Record<Locale, () => Promise<Dictionary>> = {
  "en-US": () =>
    import("./dictionaries/en-US.json").then((module) => module.default),
  "pt-BR": () =>
    import("./dictionaries/pt-BR.json").then((module) => module.default),
};

export async function getDictionary(locale: Locale): Promise<Dictionary> {
  return dictionaries[locale]();
}
