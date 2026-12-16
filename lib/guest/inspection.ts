import "server-only";

// Logique commune aux états des lieux d'entrée (client) et de sortie (ménage).
// Les appelants vérifient d'abord qui agit (lien client ou compte ménage).

import { prisma } from "@/lib/db";
import { deletePhoto, savePhoto } from "@/lib/storage";
import { CHECK_STATUSES, type CheckStatus } from "@/lib/guest/format";
import { syncAnomaly } from "@/lib/guest/anomalies";

export type Phase = "entree" | "sortie";
export type Result = { ok: true } | { ok: false; error: string };
export type CheckInput = { itemId: number; status: CheckStatus; qty?: number | null; comment?: string | null };
type Res = { id: number; propertyId: number };

const MAX_PHOTOS = 60;

export async function isSubmitted(phase: Phase, reservationId: number) {
  const row =
    phase === "entree"
      ? await prisma.inventorySubmission.findUnique({ where: { reservationId }, select: { id: true } })
      : await prisma.exitSubmission.findUnique({ where: { reservationId }, select: { id: true } });
  return Boolean(row);
}

const LOCKED = (phase: Phase) =>
  phase === "entree" ? "L'état des lieux a déjà été validé." : "L'état des lieux de sortie a déjà été validé.";

export async function saveCheckFor(phase: Phase, r: Res, input: CheckInput, userId: number | null): Promise<Result> {
  if (!CHECK_STATUSES.includes(input.status)) return { ok: false, error: "Statut inconnu." };
  if (await isSubmitted(phase, r.id)) return { ok: false, error: LOCKED(phase) };

  const item = await prisma.inventoryItem.findFirst({
    where: { id: input.itemId, propertyId: r.propertyId, active: true },
  });
  if (!item) return { ok: false, error: "Élément introuvable." };

  const comment = input.status === "ok" ? null : (input.comment ?? "").trim().slice(0, 500) || null;
  const qty =
    input.status === "ok" || input.qty == null || !Number.isFinite(input.qty)
      ? null
      : Math.max(0, Math.min(999, Math.round(input.qty)));
  const where = { reservationId_itemId: { reservationId: r.id, itemId: item.id } };
  const data = { status: input.status, qty, comment };

  if (phase === "entree") {
    await prisma.inventoryCheck.upsert({ where, create: { reservationId: r.id, itemId: item.id, ...data }, update: data });
  } else {
    await prisma.exitCheck.upsert({
      where,
      create: { reservationId: r.id, itemId: item.id, userId, ...data },
      update: { ...data, userId },
    });
  }
  await syncAnomaly(phase, r, item.id, data.status, comment);
  return { ok: true };
}

export async function markCategoryOkFor(phase: Phase, r: Res, category: string, userId: number | null): Promise<Result> {
  if (await isSubmitted(phase, r.id)) return { ok: false, error: LOCKED(phase) };
  const base = { propertyId: r.propertyId, category, active: true };
  if (phase === "entree") {
    const items = await prisma.inventoryItem.findMany({
      where: { ...base, checks: { none: { reservationId: r.id } } },
      select: { id: true },
    });
    await prisma.inventoryCheck.createMany({
      data: items.map((it) => ({ reservationId: r.id, itemId: it.id, status: "ok" })),
      skipDuplicates: true,
    });
  } else {
    const items = await prisma.inventoryItem.findMany({
      where: { ...base, exitChecks: { none: { reservationId: r.id } } },
      select: { id: true },
    });
    await prisma.exitCheck.createMany({
      data: items.map((it) => ({ reservationId: r.id, itemId: it.id, userId, status: "ok" })),
      skipDuplicates: true,
    });
  }
  return { ok: true };
}

/** Nombre d'éléments actifs du logement pas encore vérifiés. */
export async function remainingCount(phase: Phase, r: Res) {
  const where = { propertyId: r.propertyId, active: true };
  const [items, done] = await Promise.all([
    prisma.inventoryItem.count({ where }),
    phase === "entree"
      ? prisma.inventoryCheck.count({ where: { reservationId: r.id, item: where } })
      : prisma.exitCheck.count({ where: { reservationId: r.id, item: where } }),
  ]);
  return Math.max(0, items - done);
}

export async function addPhotoFor(
  phase: Phase,
  r: Res,
  fd: FormData,
  userId: number | null,
): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  if (await isSubmitted(phase, r.id)) return { ok: false, error: LOCKED(phase) };
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Aucune photo reçue." };

  const count = await prisma.inspectionPhoto.count({ where: { reservationId: r.id, phase } });
  if (count >= MAX_PHOTOS) return { ok: false, error: `Maximum ${MAX_PHOTOS} photos.` };

  let itemId: number | null = Number(fd.get("itemId")) || null;
  if (itemId) {
    const item = await prisma.inventoryItem.findFirst({ where: { id: itemId, propertyId: r.propertyId } });
    if (!item) itemId = null;
  }
  const anomalyId: number | null = Number(fd.get("anomalyId")) || null;
  if (anomalyId) {
    const a = await prisma.anomaly.findFirst({ where: { id: anomalyId, reservationId: r.id, phase } });
    if (!a) return { ok: false, error: "Signalement introuvable." };
    itemId = a.itemId;
  }

  let key: string;
  try {
    key = await savePhoto(file, `reservations/${r.id}/${phase}`);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Envoi de la photo impossible." };
  }
  const photo = await prisma.inspectionPhoto.create({ data: { reservationId: r.id, phase, itemId, anomalyId, userId, key } });
  return { ok: true, id: photo.id };
}

export async function removePhotoFor(phase: Phase, r: Res, photoId: number): Promise<Result> {
  if (await isSubmitted(phase, r.id)) return { ok: false, error: LOCKED(phase) };
  const photo = await prisma.inspectionPhoto.findFirst({ where: { id: photoId, reservationId: r.id, phase } });
  if (!photo) return { ok: false, error: "Photo introuvable." };
  await prisma.inspectionPhoto.delete({ where: { id: photo.id } });
  await deletePhoto(photo.key).catch(() => {});
  return { ok: true };
}
