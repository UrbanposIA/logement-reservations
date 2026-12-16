"use server";

// Écran propriétaire de l'inventaire : familles et éléments (glisser-déposer).
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { deletePhoto } from "@/lib/storage";

type Res = { ok: true; id?: number } | { ok: false; error: string };
const clean = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max);
const done = (id?: number): Res => {
  revalidatePath("/proprio/inventaire");
  return { ok: true, id };
};

async function family(id: number) {
  const f = await prisma.inventoryCategory.findUnique({ where: { id } });
  if (!f) throw new Error("Famille introuvable.");
  return f;
}

export async function createFamily(propertyId: number, rawName: string): Promise<Res> {
  await requireOwner();
  const name = clean(rawName, 60);
  if (!name) return { ok: false, error: "Donnez un nom à la famille." };
  if (await prisma.inventoryCategory.findFirst({ where: { propertyId, name } })) return { ok: false, error: "Cette famille existe déjà." };
  const last = await prisma.inventoryCategory.findFirst({ where: { propertyId }, orderBy: { order: "desc" } });
  const f = await prisma.inventoryCategory.create({ data: { propertyId, name, order: (last?.order ?? 0) + 10 } });
  return done(f.id);
}

export async function renameFamily(id: number, rawName: string): Promise<Res> {
  await requireOwner();
  const f = await family(id);
  const name = clean(rawName, 60);
  if (!name) return { ok: false, error: "Le nom ne peut pas être vide." };
  if (name === f.name) return { ok: true };
  if (await prisma.inventoryCategory.findFirst({ where: { propertyId: f.propertyId, name } })) return { ok: false, error: "Une famille porte déjà ce nom." };
  await prisma.$transaction([
    prisma.inventoryCategory.update({ where: { id }, data: { name } }),
    prisma.inventoryItem.updateMany({ where: { propertyId: f.propertyId, category: f.name }, data: { category: name } }),
  ]);
  return done();
}

/** Supprime une famille vide (les éléments archivés gardent leur ancien nom de famille). */
export async function deleteFamily(id: number): Promise<Res> {
  await requireOwner();
  const f = await family(id);
  const n = await prisma.inventoryItem.count({ where: { propertyId: f.propertyId, category: f.name, active: true } });
  if (n) return { ok: false, error: "Déplacez ou retirez d'abord les éléments de cette famille." };
  await prisma.inventoryCategory.delete({ where: { id } });
  return done();
}

export async function reorderFamilies(propertyId: number, ids: number[]): Promise<Res> {
  await requireOwner();
  await prisma.$transaction(
    ids.map((id, i) => prisma.inventoryCategory.updateMany({ where: { id, propertyId }, data: { order: (i + 1) * 10 } })),
  );
  return done();
}

/** Ordre complet d'une famille après un glisser-déposer ; y rattache les éléments venus d'ailleurs. */
export async function setFamilyItems(familyId: number, itemIds: number[]): Promise<Res> {
  await requireOwner();
  const f = await family(familyId);
  await prisma.$transaction(
    itemIds.map((id, i) =>
      prisma.inventoryItem.updateMany({ where: { id, propertyId: f.propertyId }, data: { category: f.name, order: (i + 1) * 10 } }),
    ),
  );
  return done();
}

export async function addItem(familyId: number, rawName: string, qty: number): Promise<Res> {
  await requireOwner();
  const f = await family(familyId);
  const name = clean(rawName, 120);
  if (!name) return { ok: false, error: "Donnez un nom à l'élément." };
  const last = await prisma.inventoryItem.findFirst({ where: { propertyId: f.propertyId, category: f.name }, orderBy: { order: "desc" } });
  const it = await prisma.inventoryItem.create({
    data: { propertyId: f.propertyId, category: f.name, name, expectedQty: Math.min(999, Math.max(1, Math.round(qty) || 1)), order: (last?.order ?? 0) + 10 },
  });
  return done(it.id);
}

export async function updateItem(id: number, rawName: string, qty: number): Promise<Res> {
  await requireOwner();
  const name = clean(rawName, 120);
  if (!name) return { ok: false, error: "Le nom ne peut pas être vide." };
  await prisma.inventoryItem.update({ where: { id }, data: { name, expectedQty: Math.min(999, Math.max(1, Math.round(qty) || 1)) } });
  return done();
}

/** Retire un élément : supprimé s'il n'a jamais servi dans un état des lieux, sinon archivé. */
export async function removeItem(id: number): Promise<Res> {
  await requireOwner();
  const used = (await prisma.inventoryCheck.count({ where: { itemId: id } })) + (await prisma.exitCheck.count({ where: { itemId: id } }));
  if (used) await prisma.inventoryItem.update({ where: { id }, data: { active: false } });
  else {
    const it = await prisma.inventoryItem.delete({ where: { id } });
    if (it.photoKey) await deletePhoto(it.photoKey).catch(() => {});
  }
  return done();
}

/** Remet un élément archivé (dans sa famille d'origine, recréée si besoin). */
export async function restoreItem(id: number): Promise<Res> {
  await requireOwner();
  const it = await prisma.inventoryItem.update({ where: { id }, data: { active: true } });
  const exists = await prisma.inventoryCategory.findFirst({ where: { propertyId: it.propertyId, name: it.category } });
  if (!exists) {
    const last = await prisma.inventoryCategory.findFirst({ where: { propertyId: it.propertyId }, orderBy: { order: "desc" } });
    await prisma.inventoryCategory.create({ data: { propertyId: it.propertyId, name: it.category, order: (last?.order ?? 0) + 10 } });
  }
  return done();
}
