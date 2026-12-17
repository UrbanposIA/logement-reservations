import "server-only";
import { trValues } from "@/lib/edit-lang";
import { prisma } from "@/lib/db";
import { photoUrls } from "@/lib/storage";

/**
 * Familles de l'inventaire d'un logement, dans l'ordre, avec leurs éléments actifs.
 * Crée au passage les familles manquantes (éléments créés avant l'existence des familles).
 */
export async function loadInventoryBoard(propertyId: number) {
  const [families, items] = await Promise.all([
    prisma.inventoryCategory.findMany({ where: { propertyId }, orderBy: [{ order: "asc" }, { id: "asc" }] }),
    prisma.inventoryItem.findMany({ where: { propertyId }, orderBy: [{ order: "asc" }, { id: "asc" }] }),
  ]);
  const known = new Set(families.map((f) => f.name));
  const missing = [...new Set(items.filter((i) => i.active).map((i) => i.category))].filter((c) => !known.has(c)).sort();
  if (missing.length) {
    let next = (families.at(-1)?.order ?? 0) + 10;
    for (const name of missing) {
      families.push(await prisma.inventoryCategory.create({ data: { propertyId, name, order: next } }));
      next += 10;
    }
  }
  const urls = await photoUrls(items.filter((i) => i.active).map((i) => i.photoKey ?? ""));
  return {
    families: families.map((f) => ({
      id: f.id,
      name: f.name,
      tr: trValues(f.translations),
      items: items
        .filter((i) => i.active && i.category === f.name)
        .map((i) => ({ id: i.id, name: i.name, tr: trValues(i.translations), expectedQty: i.expectedQty, photoUrl: i.photoKey ? urls.get(i.photoKey) ?? null : null })),
    })),
    archived: items.filter((i) => !i.active).map((i) => ({ id: i.id, name: i.name, category: i.category })),
  };
}

export type InventoryBoardData = Awaited<ReturnType<typeof loadInventoryBoard>>;
