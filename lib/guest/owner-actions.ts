"use server";

// Actions du propriétaire pour la partie client : infos maison, inventaire, messages.
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";

function str(fd: FormData, key: string, max = 5000) {
  return String(fd.get(key) ?? "").trim().slice(0, max);
}
function int(fd: FormData, key: string, fallback = 0) {
  const n = Number(fd.get(key));
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

/** Logement ciblé par un formulaire (champ caché propertyId). */
async function propertyIdFrom(fd: FormData) {
  const p = await prisma.property.findUnique({ where: { id: int(fd, "propertyId") }, select: { id: true } });
  if (!p) throw new Error("Logement introuvable.");
  return p.id;
}

/**
 * Copie les infos maison ou l'inventaire d'un logement vers un autre (qui doit être vide).
 * Champs : from, to, what = "maison" | "inventaire".
 */
export async function copyFromProperty(fd: FormData) {
  await requireOwner();
  const from = int(fd, "from");
  const to = int(fd, "to");
  const what = str(fd, "what", 20);
  if (!from || !to || from === to) return;
  if (what === "maison") {
    if (await prisma.houseInfoSection.count({ where: { propertyId: to } })) return;
    const rows = await prisma.houseInfoSection.findMany({ where: { propertyId: from } });
    await prisma.houseInfoSection.createMany({
      data: rows.map(({ title, icon, body, order }) => ({ propertyId: to, title, icon, body, order })),
    });
    revalidatePath("/proprio/maison");
  } else if (what === "inventaire") {
    if (await prisma.inventoryItem.count({ where: { propertyId: to } })) return;
    const rows = await prisma.inventoryItem.findMany({ where: { propertyId: from, active: true } });
    await prisma.inventoryItem.createMany({
      data: rows.map(({ category, name, expectedQty, order }) => ({ propertyId: to, category, name, expectedQty, order })),
    });
    revalidatePath("/proprio/inventaire");
  }
}

// ---- Infos maison ----
export async function saveSection(fd: FormData) {
  await requireOwner();
  const id = int(fd, "id", 0);
  const data = {
    title: str(fd, "title", 120) || "Sans titre",
    icon: str(fd, "icon", 8) || null,
    body: str(fd, "body", 10000),
    order: int(fd, "order", 0),
  };
  if (id) await prisma.houseInfoSection.update({ where: { id }, data });
  else await prisma.houseInfoSection.create({ data: { ...data, propertyId: await propertyIdFrom(fd) } });
  revalidatePath("/proprio/maison");
}

export async function deleteSection(fd: FormData) {
  await requireOwner();
  await prisma.houseInfoSection.delete({ where: { id: int(fd, "id") } });
  revalidatePath("/proprio/maison");
}

// ---- Inventaire ----
export async function saveItem(fd: FormData) {
  await requireOwner();
  const id = int(fd, "id", 0);
  const data = {
    category: str(fd, "category", 60) || "Divers",
    name: str(fd, "name", 120) || "Sans nom",
    expectedQty: Math.max(1, int(fd, "expectedQty", 1)),
    order: int(fd, "order", 0),
  };
  if (id) await prisma.inventoryItem.update({ where: { id }, data });
  else await prisma.inventoryItem.create({ data: { ...data, propertyId: await propertyIdFrom(fd) } });
  revalidatePath("/proprio/inventaire");
}

/** Retire un élément : supprimé s'il n'a jamais été contrôlé, sinon archivé pour garder l'historique. */
export async function removeItem(fd: FormData) {
  await requireOwner();
  const id = int(fd, "id");
  const used = await prisma.inventoryCheck.count({ where: { itemId: id } });
  if (used) await prisma.inventoryItem.update({ where: { id }, data: { active: false } });
  else await prisma.inventoryItem.delete({ where: { id } });
  revalidatePath("/proprio/inventaire");
}

export async function restoreItem(fd: FormData) {
  await requireOwner();
  await prisma.inventoryItem.update({ where: { id: int(fd, "id") }, data: { active: true } });
  revalidatePath("/proprio/inventaire");
}

// ---- Messages ----
export async function replyToGuest(fd: FormData) {
  await requireOwner();
  const reservationId = int(fd, "reservationId");
  const body = str(fd, "body", 2000);
  if (!reservationId || !body) return;
  await prisma.$transaction([
    prisma.guestMessage.updateMany({
      where: { reservationId, fromOwner: false, readAt: null },
      data: { readAt: new Date() },
    }),
    prisma.guestMessage.create({ data: { reservationId, body, fromOwner: true } }),
  ]);
  revalidatePath("/proprio/messages");
  revalidatePath(`/proprio/reservations/${reservationId}`);
}

export async function markGuestMessagesRead(fd: FormData) {
  await requireOwner();
  const reservationId = int(fd, "reservationId");
  await prisma.guestMessage.updateMany({
    where: { reservationId, fromOwner: false, readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/proprio/messages");
  revalidatePath(`/proprio/reservations/${reservationId}`);
}
