"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { CONTENT_LANGS, readTranslations, type Translations } from "@/lib/content-i18n";
import { deeplTranslate } from "@/lib/deepl";

// Champs traduisibles par type de ligne (les mêmes que la page Traductions).
const FIELDS = {
  property: ["emergencyInfo", "depositAmount", "depositTerms", "accessCode"],
  section: ["title", "body"],
  family: ["name"],
  item: ["name"],
  photo: ["caption"],
} as const;
type Kind = keyof typeof FIELDS;

type Row = { id: number; translations: unknown } & Record<string, unknown>;

/** Enregistre toutes les traductions d'un logement (champs « t|type|id|champ|langue »). */
export async function saveTranslations(fd: FormData) {
  await requireOwner();
  const propertyId = Math.round(Number(fd.get("propertyId")));
  if (!propertyId) return;

  // Valeurs envoyées, regroupées par ligne.
  const sent = new Map<string, Map<string, string>>();
  for (const [k, v] of fd.entries()) {
    const [p, kind, id, field, lang] = k.split("|");
    if (p !== "t" || !(kind in FIELDS) || !(CONTENT_LANGS as readonly string[]).includes(lang)) continue;
    if (!(FIELDS[kind as Kind] as readonly string[]).includes(field)) continue;
    const key = `${kind}|${id}`;
    if (!sent.has(key)) sent.set(key, new Map());
    sent.get(key)!.set(`${field}|${lang}`, String(v).trim().slice(0, 8000));
  }

  const [property, sections, families, items, photos] = await Promise.all([
    prisma.property.findMany({ where: { id: propertyId } }),
    prisma.houseInfoSection.findMany({ where: { propertyId } }),
    prisma.inventoryCategory.findMany({ where: { propertyId } }),
    prisma.inventoryItem.findMany({ where: { propertyId } }),
    prisma.propertyPhoto.findMany({ where: { propertyId } }),
  ]);
  const rows: Record<Kind, Row[]> = { property, section: sections, family: families, item: items, photo: photos };

  const updates: { kind: Kind; id: number; translations: Translations }[] = [];
  for (const kind of Object.keys(FIELDS) as Kind[]) {
    for (const row of rows[kind]) {
      const values = sent.get(`${kind}|${row.id}`);
      if (!values) continue;
      const old = readTranslations(row.translations);
      const next: Translations = { en: { ...old.en }, nl: { ...old.nl }, src: { ...old.src } };
      let changed = false;
      for (const field of FIELDS[kind]) {
        for (const lang of CONTENT_LANGS) {
          const v = values.get(`${field}|${lang}`);
          if (v === undefined) continue;
          if ((old[lang]?.[field] ?? "") !== v) changed = true;
          if (v) next[lang]![field] = v;
          else delete next[lang]![field];
        }
        // Le français de référence est celui du moment où la traduction est enregistrée.
        const fr = String(row[field] ?? "");
        if (next.src![field] !== fr && (next.en![field] || next.nl![field])) {
          next.src![field] = fr;
          changed = true;
        }
      }
      if (changed) updates.push({ kind, id: row.id, translations: next });
    }
  }

  await prisma.$transaction(
    updates.map(({ kind, id, translations }) => {
      const data = { translations };
      switch (kind) {
        case "property":
          return prisma.property.update({ where: { id }, data });
        case "section":
          return prisma.houseInfoSection.update({ where: { id }, data });
        case "family":
          return prisma.inventoryCategory.update({ where: { id }, data });
        case "item":
          return prisma.inventoryItem.update({ where: { id }, data });
        case "photo":
          return prisma.propertyPhoto.update({ where: { id }, data });
      }
    }),
  );
  revalidatePath("/proprio", "layout");
  redirect(`/proprio/traductions?logement=${propertyId}&ok=${updates.length}`);
}

/** Bouton « Traduire » : traduction automatique DeepL de textes français. */
export async function autoTranslate(texts: string[], lang: "en" | "nl"): Promise<{ ok: true; texts: string[] } | { ok: false; error: string }> {
  await requireOwner();
  if (lang !== "en" && lang !== "nl") return { ok: false, error: "Langue inconnue." };
  const clean = texts.slice(0, 300).map((t) => String(t).slice(0, 8000));
  try {
    return { ok: true, texts: await deeplTranslate(clean, lang) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Traduction impossible." };
  }
}
