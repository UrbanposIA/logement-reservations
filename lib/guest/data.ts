import "server-only";
import { prisma } from "@/lib/db";
import { convertStoredHeic, photoUrl, photoUrls } from "@/lib/storage";
import { imageKeys } from "@/lib/house-images";
import { localize, tr } from "@/lib/content-i18n";

export async function getHouseInfo(propertyId: number) {
  return prisma.houseInfoSection.findMany({ where: { propertyId }, orderBy: [{ order: "asc" }, { id: "asc" }] });
}

/** Sections + URL temporaires des images insérées dans leurs textes. */
export async function getHouseInfoWithImages(propertyId: number) {
  const sections = await getHouseInfo(propertyId);
  const urls = await photoUrls(sections.flatMap((s) => imageKeys(s.body)));
  return { sections, images: Object.fromEntries(urls) as Record<string, string> };
}

/**
 * Convertit en JPEG les photos du logement restées en HEIC (envoyées avant la conversion automatique),
 * dans la limite d'environ 20 secondes ; le reste sera converti au prochain affichage.
 */
export async function repairHeicGallery(propertyId: number) {
  const rows = await prisma.propertyPhoto.findMany({
    where: { propertyId, OR: [{ key: { endsWith: ".heic" } }, { key: { endsWith: ".heif" } }] },
    orderBy: { order: "asc" },
  });
  const start = Date.now();
  for (const r of rows) {
    if (Date.now() - start > 20_000) break;
    const next = await convertStoredHeic(r.key).catch(() => null);
    if (next) await prisma.propertyPhoto.update({ where: { id: r.id }, data: { key: next } });
  }
}

/** Photos du logement, dans l'ordre choisi, avec leur URL temporaire. */
export async function getPropertyGallery(propertyId: number, lang = "fr") {
  const rows = await prisma.propertyPhoto.findMany({ where: { propertyId }, orderBy: [{ order: "asc" }, { id: "asc" }] });
  const urls = await photoUrls(rows.map((r) => r.key));
  return rows.flatMap((r) => {
    const url = urls.get(r.key);
    return url ? [{ id: r.id, url, caption: tr(r, "caption", lang) }] : [];
  });
}

/** Ajoute l'URL de l'imagette à chaque élément d'inventaire (null sans imagette). */
export async function withItemPhotos<T extends { photoKey: string | null }>(items: T[]) {
  const urls = await photoUrls(items.map((i) => i.photoKey ?? ""));
  return items.map((i) => ({ ...i, photoUrl: i.photoKey ? urls.get(i.photoKey) ?? null : null }));
}

export async function getActiveInventory(propertyId: number) {
  const [items, families] = await Promise.all([
    prisma.inventoryItem.findMany({
      where: { propertyId, active: true },
      orderBy: [{ category: "asc" }, { order: "asc" }, { id: "asc" }],
    }),
    prisma.inventoryCategory.findMany({ where: { propertyId }, select: { name: true, order: true } }),
  ]);
  // Familles dans l'ordre choisi par le propriétaire (sinon ordre alphabétique).
  const rank = new Map(families.map((f) => [f.name, f.order]));
  const r = (c: string) => rank.get(c) ?? Number.MAX_SAFE_INTEGER;
  return items.sort((a, b) => r(a.category) - r(b.category) || a.category.localeCompare(b.category) || a.order - b.order || a.id - b.id);
}

/** Regroupe une liste par catégorie en gardant l'ordre d'apparition. */
export function groupByCategory<T extends { category: string }>(items: T[]) {
  const groups = new Map<string, T[]>();
  for (const it of items) {
    if (!groups.has(it.category)) groups.set(it.category, []);
    groups.get(it.category)!.push(it);
  }
  return [...groups.entries()].map(([category, items]) => ({ category, items }));
}

export type PhotoView = { id: number; itemId: number | null; anomalyId: number | null; url: string };

/** Photos d'un état des lieux, avec leur URL temporaire. Une photo illisible est ignorée. */
export async function getPhotos(reservationId: number, phase: "entree" | "sortie"): Promise<PhotoView[]> {
  const rows = await prisma.inspectionPhoto.findMany({
    where: { reservationId, phase },
    orderBy: { createdAt: "asc" },
  });
  const views = await Promise.all(
    rows.map(async (p) => {
      try {
        return { id: p.id, itemId: p.itemId, anomalyId: p.anomalyId, url: await photoUrl(p.key) };
      } catch {
        return null;
      }
    }),
  );
  return views.filter((v): v is PhotoView => v !== null);
}

/** Noms des familles d'inventaire dans la langue demandée (clé : nom français). */
async function familyLabels(propertyId: number, lang: string) {
  const families = await prisma.inventoryCategory.findMany({ where: { propertyId } });
  return new Map(families.map((f) => [f.name, tr(f, "name", lang)]));
}

/** Données de la page client. Le contenu du propriétaire est traduit si une traduction existe (lang = fr | en | nl). */
export async function getGuestData(reservation: { id: number; propertyId: number }, lang = "fr") {
  const [house, items, labels, checks, submission, messages, photos, gallery] = await Promise.all([
    getHouseInfoWithImages(reservation.propertyId),
    getActiveInventory(reservation.propertyId).then(withItemPhotos),
    familyLabels(reservation.propertyId, lang),
    prisma.inventoryCheck.findMany({ where: { reservationId: reservation.id } }),
    prisma.inventorySubmission.findUnique({ where: { reservationId: reservation.id } }),
    prisma.guestMessage.findMany({ where: { reservationId: reservation.id }, orderBy: { createdAt: "asc" } }),
    getPhotos(reservation.id, "entree"),
    getPropertyGallery(reservation.propertyId, lang),
  ]);
  return {
    sections: house.sections.map((x) => localize(x, ["title", "body"], lang)),
    images: house.images,
    // `category` reste le nom français (clé des actions) ; `categoryLabel` est le nom affiché.
    items: items.map((i) => ({ ...localize(i, ["name"], lang), categoryLabel: labels.get(i.category) ?? i.category })),
    checks,
    submission,
    messages,
    photos,
    gallery,
  };
}
