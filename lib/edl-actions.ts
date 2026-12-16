"use server";

// Actions du propriétaire sur les états des lieux : traiter une anomalie, clôturer une sortie.

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { saveSignature, signatureError } from "@/lib/signature";
import { deletePhoto } from "@/lib/storage";

type Result = { ok: true } | { ok: false; error: string };

function refresh(reservationId: number) {
  revalidatePath("/proprio", "layout");
  revalidatePath(`/proprio/etats-des-lieux/${reservationId}`);
}

export async function resolveAnomaly(id: number, resolution: string): Promise<Result> {
  const owner = await requireOwner();
  const a = await prisma.anomaly.findUnique({ where: { id } });
  if (!a) return { ok: false, error: "Anomalie introuvable." };
  await prisma.anomaly.update({
    where: { id },
    data: {
      status: "traitee",
      resolution: resolution.trim().slice(0, 1000) || null,
      resolvedAt: new Date(),
      resolvedById: owner.id,
    },
  });
  refresh(a.reservationId);
  return { ok: true };
}

export async function reopenAnomaly(id: number): Promise<Result> {
  await requireOwner();
  const a = await prisma.anomaly.findUnique({ where: { id } });
  if (!a) return { ok: false, error: "Anomalie introuvable." };
  await prisma.anomaly.update({
    where: { id },
    data: { status: "ouverte", resolution: null, resolvedAt: null, resolvedById: null },
  });
  refresh(a.reservationId);
  return { ok: true };
}

/** Le propriétaire relit la sortie validée par le ménage et la clôture, avec sa signature. */
export async function closeExit(reservationId: number, input: { note?: string; signature: string }): Promise<Result> {
  const owner = await requireOwner();
  const exit = await prisma.exitSubmission.findUnique({ where: { reservationId } });
  if (!exit) return { ok: false, error: "La sortie n'a pas encore été validée par le ménage." };
  if (exit.closedAt) return { ok: false, error: "Cet état des lieux est déjà clôturé." };
  const sigErr = signatureError(input.signature);
  if (sigErr) return { ok: false, error: sigErr };

  let key: string;
  try {
    key = await saveSignature(input.signature, `reservations/${reservationId}/signatures`);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Signature impossible à enregistrer." };
  }
  const { count } = await prisma.exitSubmission.updateMany({
    where: { reservationId, closedAt: null },
    data: {
      closedAt: new Date(),
      closedById: owner.id,
      closingNote: (input.note ?? "").trim().slice(0, 2000) || null,
      ownerSignatureKey: key,
    },
  });
  if (count === 0) return { ok: false, error: "Cet état des lieux est déjà clôturé." };
  refresh(reservationId);
  return { ok: true };
}

/** Rouvre une sortie clôturée (erreur de manipulation). La signature du propriétaire est retirée. */
export async function reopenExit(reservationId: number): Promise<Result> {
  await requireOwner();
  const exit = await prisma.exitSubmission.findUnique({ where: { reservationId }, select: { ownerSignatureKey: true } });
  await prisma.exitSubmission.updateMany({
    where: { reservationId },
    data: { closedAt: null, closedById: null, closingNote: null, ownerSignatureKey: null },
  });
  if (exit?.ownerSignatureKey) await deletePhoto(exit.ownerSignatureKey).catch(() => {});
  refresh(reservationId);
  return { ok: true };
}
