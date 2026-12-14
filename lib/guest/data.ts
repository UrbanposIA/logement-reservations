import "server-only";
import { prisma } from "@/lib/db";

export async function getHouseInfo() {
  return prisma.houseInfoSection.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }] });
}

export async function getActiveInventory() {
  return prisma.inventoryItem.findMany({
    where: { active: true },
    orderBy: [{ category: "asc" }, { order: "asc" }, { id: "asc" }],
  });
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

export async function getGuestData(reservationId: number) {
  const [sections, items, checks, submission, messages] = await Promise.all([
    getHouseInfo(),
    getActiveInventory(),
    prisma.inventoryCheck.findMany({ where: { reservationId } }),
    prisma.inventorySubmission.findUnique({ where: { reservationId } }),
    prisma.guestMessage.findMany({ where: { reservationId }, orderBy: { createdAt: "asc" } }),
  ]);
  return { sections, items, checks, submission, messages };
}
