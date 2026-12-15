import "server-only";
import { prisma } from "@/lib/db";
import { photoUrl } from "@/lib/storage";

export async function getHouseInfo(propertyId: number) {
  return prisma.houseInfoSection.findMany({ where: { propertyId }, orderBy: [{ order: "asc" }, { id: "asc" }] });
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

export type PhotoView = { id: number; itemId: number | null; url: string };

/** Photos d'un état des lieux, avec leur URL temporaire. Une photo illisible est ignorée. */
export async function getPhotos(reservationId: number, phase: "entree" | "sortie"): Promise<PhotoView[]> {
  const rows = await prisma.inspectionPhoto.findMany({
    where: { reservationId, phase },
    orderBy: { createdAt: "asc" },
  });
  const views = await Promise.all(
    rows.map(async (p) => {
      try {
        return { id: p.id, itemId: p.itemId, url: await photoUrl(p.key) };
      } catch {
        return null;
      }
    }),
  );
  return views.filter((v): v is PhotoView => v !== null);
}

export async function getGuestData(reservation: { id: number; propertyId: number }) {
  const [sections, items, checks, submission, messages, photos] = await Promise.all([
    getHouseInfo(reservation.propertyId),
    getActiveInventory(reservation.propertyId),
    prisma.inventoryCheck.findMany({ where: { reservationId: reservation.id } }),
    prisma.inventorySubmission.findUnique({ where: { reservationId: reservation.id } }),
    prisma.guestMessage.findMany({ where: { reservationId: reservation.id }, orderBy: { createdAt: "asc" } }),
    getPhotos(reservation.id, "entree"),
  ]);
  return { sections, items, checks, submission, messages, photos };
}
