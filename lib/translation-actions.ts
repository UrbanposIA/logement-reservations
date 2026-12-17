"use server";

// Traductions EN/NL du contenu montré au client, modifiées directement dans les pages
// (Infos maison, Inventaire, Paramètres) : bouton « Traduire » et sélecteur de langue FR / EN / NL.

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { deeplTranslate } from "@/lib/deepl";
import { CONTENT_LANGS, readTranslations, type ContentLang, type Translations } from "@/lib/content-i18n";
import { TR_FIELDS, type TrKind } from "@/lib/content-lang";

type Res<T = object> = ({ ok: true } & T) | { ok: false; error: string };
type Row = { id: number; propertyId: number; translations: unknown } & Record<string, unknown>;

async function loadRow(kind: TrKind, id: number): Promise<Row | null> {
  switch (kind) {
    case "property": {
      const r = await prisma.property.findUnique({ where: { id } });
      return r ? { ...r, propertyId: r.id } : null;
    }
    case "section":
      return prisma.houseInfoSection.findUnique({ where: { id } });
    case "family":
      return prisma.inventoryCategory.findUnique({ where: { id } });
    case "item":
      return prisma.inventoryItem.findUnique({ where: { id } });
    case "photo":
      return prisma.propertyPhoto.findUnique({ where: { id } });
  }
}

async function writeRow(kind: TrKind, id: number, translations: Translations) {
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
}

/** Nouvelles traductions d'une ligne ; `src` garde le français traduit (pour repérer ce qui est à revoir). */
function merge(row: Row, kind: TrKind, lang: ContentLang, values: Record<string, string>): Translations {
  const old = readTranslations(row.translations);
  const next: Translations = { en: { ...old.en }, nl: { ...old.nl }, src: { ...old.src } };
  for (const field of TR_FIELDS[kind]) {
    if (!(field in values)) continue;
    const v = String(values[field] ?? "").trim().slice(0, 8000);
    if (v) next[lang]![field] = v;
    else delete next[lang]![field];
    next.src![field] = String(row[field] ?? "");
  }
  return next;
}

const done = () => revalidatePath("/proprio", "layout");

/** Enregistre la traduction (une langue) des champs d'une ligne. */
export async function saveTranslation(kind: TrKind, id: number, lang: ContentLang, values: Record<string, string>): Promise<Res> {
  await requireOwner();
  if (!(kind in TR_FIELDS) || !CONTENT_LANGS.includes(lang)) return { ok: false, error: "Demande invalide." };
  const row = await loadRow(kind, id);
  if (!row) return { ok: false, error: "Élément introuvable." };
  await writeRow(kind, id, merge(row, kind, lang, values));
  done();
  return { ok: true };
}

/** Texte(s) français → langue demandée, sans rien enregistrer (pour préremplir un formulaire). */
export async function translateTexts(texts: string[], lang: ContentLang): Promise<Res<{ texts: string[] }>> {
  await requireOwner();
  if (!CONTENT_LANGS.includes(lang)) return { ok: false, error: "Langue inconnue." };
  try {
    return { ok: true, texts: await deeplTranslate(texts.slice(0, 300).map((t) => String(t).slice(0, 8000)), lang) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Traduction impossible." };
  }
}

/**
 * Bouton « Traduire » : traduit et enregistre des lignes dans une ou deux langues.
 * onlyMissing : ne remplit que les champs sans traduction (ou dont le français a changé).
 */
export async function translateAndSave(
  targets: { kind: TrKind; id: number }[],
  langs: ContentLang[],
  onlyMissing = false,
): Promise<Res<{ count: number }>> {
  await requireOwner();
  const rows: { kind: TrKind; row: Row }[] = [];
  for (const t of targets.slice(0, 500)) {
    if (!(t.kind in TR_FIELDS)) continue;
    const row = await loadRow(t.kind, t.id);
    if (row) rows.push({ kind: t.kind, row });
  }
  let count = 0;
  try {
    for (const lang of langs.filter((l) => CONTENT_LANGS.includes(l))) {
      const jobs: { i: number; field: string; fr: string }[] = [];
      rows.forEach(({ kind, row }, i) => {
        const t = readTranslations(row.translations);
        for (const field of TR_FIELDS[kind]) {
          const fr = String(row[field] ?? "");
          if (!fr.trim()) continue;
          const has = t[lang]?.[field]?.trim();
          if (onlyMissing && has && t.src?.[field] === fr) continue;
          jobs.push({ i, field, fr });
        }
      });
      if (jobs.length === 0) continue;
      const out = await deeplTranslate(jobs.map((j) => j.fr), lang);
      const perRow = new Map<number, Record<string, string>>();
      jobs.forEach((j, k) => {
        if (!perRow.has(j.i)) perRow.set(j.i, {});
        perRow.get(j.i)![j.field] = out[k];
      });
      for (const [i, values] of perRow) {
        const { kind, row } = rows[i];
        const translations = merge(row, kind, lang, values);
        await writeRow(kind, row.id, translations);
        row.translations = translations; // pour la langue suivante
        count += Object.keys(values).length;
      }
    }
  } catch (e) {
    done();
    return { ok: false, error: e instanceof Error ? e.message : "Traduction impossible." };
  }
  done();
  return { ok: true, count };
}

/** « Tout traduire » d'un logement : tout ce qui manque, en anglais et en néerlandais. */
export async function translateProperty(propertyId: number): Promise<Res<{ count: number }>> {
  await requireOwner();
  const [sections, families, items, photos] = await Promise.all([
    prisma.houseInfoSection.findMany({ where: { propertyId }, select: { id: true } }),
    prisma.inventoryCategory.findMany({ where: { propertyId }, select: { id: true } }),
    prisma.inventoryItem.findMany({ where: { propertyId, active: true }, select: { id: true } }),
    prisma.propertyPhoto.findMany({ where: { propertyId }, select: { id: true } }),
  ]);
  return translateAndSave(
    [
      { kind: "property", id: propertyId },
      ...sections.map((r) => ({ kind: "section" as const, id: r.id })),
      ...families.map((r) => ({ kind: "family" as const, id: r.id })),
      ...items.map((r) => ({ kind: "item" as const, id: r.id })),
      ...photos.map((r) => ({ kind: "photo" as const, id: r.id })),
    ],
    ["en", "nl"],
    true,
  );
}
