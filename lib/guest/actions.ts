"use server";

// Actions appelées depuis la page client /s/[token].
// Chaque action revérifie le lien : token valide, réservation non annulée, fenêtre ouverte.

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { findReservationByToken } from "@/lib/access";
import { CHECK_STATUSES, type CheckStatus } from "@/lib/guest/format";

type Result = { ok: true } | { ok: false; error: string };

async function openReservation(token: string) {
  const access = await findReservationByToken(token);
  if (!access || !access.open) return null;
  return access.reservation;
}

export async function saveCheck(
  token: string,
  input: { itemId: number; status: CheckStatus; qty?: number | null; comment?: string | null },
): Promise<Result> {
  const reservation = await openReservation(token);
  if (!reservation) return { ok: false, error: "Ce lien n'est plus actif." };
  if (!CHECK_STATUSES.includes(input.status)) return { ok: false, error: "Statut inconnu." };

  const submitted = await prisma.inventorySubmission.findUnique({ where: { reservationId: reservation.id } });
  if (submitted) return { ok: false, error: "L'état des lieux a déjà été validé." };

  const item = await prisma.inventoryItem.findFirst({ where: { id: input.itemId, active: true } });
  if (!item) return { ok: false, error: "Élément introuvable." };

  const comment = input.status === "ok" ? null : (input.comment ?? "").trim().slice(0, 500) || null;
  const qty =
    input.status === "ok" || input.qty == null || !Number.isFinite(input.qty)
      ? null
      : Math.max(0, Math.min(999, Math.round(input.qty)));

  await prisma.inventoryCheck.upsert({
    where: { reservationId_itemId: { reservationId: reservation.id, itemId: item.id } },
    create: { reservationId: reservation.id, itemId: item.id, status: input.status, qty, comment },
    update: { status: input.status, qty, comment },
  });
  return { ok: true };
}

/** Marque OK tous les éléments d'une catégorie qui n'ont pas encore de statut. */
export async function markCategoryOk(token: string, category: string): Promise<Result> {
  const reservation = await openReservation(token);
  if (!reservation) return { ok: false, error: "Ce lien n'est plus actif." };
  const submitted = await prisma.inventorySubmission.findUnique({ where: { reservationId: reservation.id } });
  if (submitted) return { ok: false, error: "L'état des lieux a déjà été validé." };

  const items = await prisma.inventoryItem.findMany({
    where: { category, active: true, checks: { none: { reservationId: reservation.id } } },
    select: { id: true },
  });
  await prisma.$transaction(
    items.map((it) =>
      prisma.inventoryCheck.create({ data: { reservationId: reservation.id, itemId: it.id, status: "ok" } }),
    ),
  );
  return { ok: true };
}

export async function submitInventory(
  token: string,
  input: { signatureName: string; generalComment?: string },
): Promise<Result> {
  const reservation = await openReservation(token);
  if (!reservation) return { ok: false, error: "Ce lien n'est plus actif." };

  const signatureName = input.signatureName.trim().slice(0, 120);
  if (signatureName.length < 2) return { ok: false, error: "Indiquez votre nom pour valider." };

  const [itemCount, checkCount] = await Promise.all([
    prisma.inventoryItem.count({ where: { active: true } }),
    prisma.inventoryCheck.count({ where: { reservationId: reservation.id, item: { active: true } } }),
  ]);
  if (checkCount < itemCount) {
    return { ok: false, error: `Il reste ${itemCount - checkCount} élément(s) à vérifier.` };
  }

  try {
    await prisma.inventorySubmission.create({
      data: {
        reservationId: reservation.id,
        signatureName,
        generalComment: (input.generalComment ?? "").trim().slice(0, 2000) || null,
      },
    });
  } catch {
    return { ok: false, error: "L'état des lieux a déjà été validé." };
  }
  revalidatePath(`/s/${token}`);
  return { ok: true };
}

export async function sendGuestMessage(token: string, body: string): Promise<Result> {
  const reservation = await openReservation(token);
  if (!reservation) return { ok: false, error: "Ce lien n'est plus actif." };

  const text = body.trim().slice(0, 2000);
  if (!text) return { ok: false, error: "Votre message est vide." };

  // Limite simple contre l'abus : 20 messages par heure et par réservation.
  const recent = await prisma.guestMessage.count({
    where: { reservationId: reservation.id, fromOwner: false, createdAt: { gte: new Date(Date.now() - 3600_000) } },
  });
  if (recent >= 20) return { ok: false, error: "Trop de messages envoyés, réessayez dans un moment." };

  await prisma.guestMessage.create({ data: { reservationId: reservation.id, body: text } });
  revalidatePath(`/s/${token}`);
  return { ok: true };
}

/** Le client a vu les réponses du propriétaire. */
export async function markOwnerRepliesRead(token: string): Promise<void> {
  const reservation = await openReservation(token);
  if (!reservation) return;
  await prisma.guestMessage.updateMany({
    where: { reservationId: reservation.id, fromOwner: true, readAt: null },
    data: { readAt: new Date() },
  });
}
