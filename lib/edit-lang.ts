import "server-only";
import type { TrValues } from "@/lib/content-lang";
import { readTranslations } from "@/lib/content-i18n";

/** Traductions d'une ligne, en objet simple pour un composant client. */
export const trValues = (v: unknown): TrValues => {
  const t = readTranslations(v);
  return { en: t.en ?? {}, nl: t.nl ?? {}, src: t.src ?? {} };
};
