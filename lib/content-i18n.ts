// Traductions du contenu écrit par le propriétaire (infos pratiques, inventaire, page client…).
// Le français est le texte de base, dans les colonnes habituelles. Les versions anglaise et
// néerlandaise sont dans la colonne JSON `translations` de chaque ligne :
//   { "en": { "title": "…" }, "nl": { "title": "…" }, "src": { "title": "<français traduit>" } }
// `src` garde le français tel qu'il était à la traduction : s'il a changé depuis, la traduction
// est signalée « à revoir » (elle reste affichée en attendant). Sans traduction : le français.

export const CONTENT_LANGS = ["en", "nl"] as const;
export type ContentLang = (typeof CONTENT_LANGS)[number];

export type Translations = Partial<Record<ContentLang | "src", Record<string, string>>>;

export function readTranslations(v: unknown): Translations {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Translations) : {};
}

/** Texte d'un champ dans la langue demandée (français si pas de traduction). */
export function tr<T extends { translations: unknown }>(row: T, field: keyof T & string, lang: string): string {
  const fr = String(row[field] ?? "");
  if (lang !== "en" && lang !== "nl") return fr;
  const t = readTranslations(row.translations)[lang]?.[field];
  return t && t.trim() ? t : fr;
}

/** État de la traduction d'un champ, pour la page Traductions. */
export function trState(row: { translations: unknown }, field: string, fr: string): "vide" | "ok" | "manque" | "a_revoir" {
  if (!fr.trim()) return "vide";
  const t = readTranslations(row.translations);
  if (!CONTENT_LANGS.every((l) => t[l]?.[field]?.trim())) return "manque";
  return t.src?.[field] !== undefined && t.src[field] !== fr ? "a_revoir" : "ok";
}

/** Copie d'une ligne avec les champs donnés remplacés par leur traduction. */
export function localize<T extends { translations: unknown }>(row: T, fields: (keyof T & string)[], lang: string): T {
  if (lang !== "en" && lang !== "nl") return row;
  const out = { ...row };
  for (const f of fields) (out as Record<string, unknown>)[f] = tr(row, f, lang);
  return out;
}
