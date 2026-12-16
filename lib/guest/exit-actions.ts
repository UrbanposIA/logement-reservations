"use server";

// Actions de l'état des lieux de sortie, faites par la personne du ménage (ou le propriétaire).

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { notify } from "@/lib/push";
import { hasPermission } from "@/lib/settings";
import { exitOpensAt } from "@/lib/guest/exit-rules";
import { createFreeAnomaly, deleteFreeAnomaly } from "@/lib/guest/anomalies";
import { saveSignature, signatureError } from "@/lib/signature";
import {
  addPhotoFor,
  markCategoryOkFor,
  remainingCount,
  removePhotoFor,
  saveCheckFor,
  isSubmitted,
  type CheckInput,
  type Result,
} from "@/lib/guest/inspection";

const NOT_AVAILABLE = { ok: false as const, error: "Cet état des lieux de sortie n'est pas disponible." };

async function exitReservation(reservationId: number) {
  const user = await hasPermission("sorties");
  if (!user) return null;
  const r = await prisma.reservation.findUnique({ where: { id: reservationId } });
  if (!r || r.status === "annulee" || Date.now() < exitOpensAt(r).getTime()) return null;
  return { r, user };
}

export async function saveExitCheck(reservationId: number, input: CheckInput): Promise<Result> {
  const x = await exitReservation(reservationId);
  return x ? saveCheckFor("sortie", x.r, input, x.user.id) : NOT_AVAILABLE;
}

export async function markExitCategoryOk(reservationId: number, category: string): Promise<Result> {
  const x = await exitReservation(reservationId);
  return x ? markCategoryOkFor("sortie", x.r, category, x.user.id) : NOT_AVAILABLE;
}

export async function uploadExitPhoto(reservationId: number, fd: FormData) {
  const x = await exitReservation(reservationId);
  return x ? addPhotoFor("sortie", x.r, fd, x.user.id) : NOT_AVAILABLE;
}

export async function deleteExitPhoto(reservationId: number, photoId: number): Promise<Result> {
  const x = await exitReservation(reservationId);
  return x ? removePhotoFor("sortie", x.r, photoId) : NOT_AVAILABLE;
}

/** Problème hors inventaire (tache, meuble, appareil…) : devient une alerte pour le propriétaire. */
export async function reportExitProblem(
  reservationId: number,
  input: { title: string; comment?: string },
): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  const x = await exitReservation(reservationId);
  if (!x) return NOT_AVAILABLE;
  if (await isSubmitted("sortie", x.r.id)) return { ok: false, error: "L'état des lieux de sortie a déjà été validé." };
  return createFreeAnomaly("sortie", x.r, input);
}

export async function deleteExitProblem(reservationId: number, anomalyId: number): Promise<Result> {
  const x = await exitReservation(reservationId);
  if (!x) return NOT_AVAILABLE;
  if (await isSubmitted("sortie", x.r.id)) return { ok: false, error: "L'état des lieux de sortie a déjà été validé." };
  return deleteFreeAnomaly(x.r, anomalyId);
}

export async function submitExit(
  reservationId: number,
  input: { generalComment?: string; signatureName: string; signature: string },
): Promise<Result> {
  const x = await exitReservation(reservationId);
  if (!x) return NOT_AVAILABLE;

  const signatureName = input.signatureName.trim().slice(0, 120);
  if (signatureName.length < 2) return { ok: false, error: "Indiquez votre nom pour valider." };
  const sigErr = signatureError(input.signature);
  if (sigErr) return { ok: false, error: sigErr };

  const left = await remainingCount("sortie", x.r);
  if (left > 0) return { ok: false, error: `Il reste ${left} élément(s) à vérifier.` };
  if (await isSubmitted("sortie", x.r.id)) return { ok: false, error: "L'état des lieux de sortie a déjà été validé." };

  let signatureKey: string;
  try {
    signatureKey = await saveSignature(input.signature, `reservations/${reservationId}/signatures`);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Signature impossible à enregistrer." };
  }
  try {
    await prisma.exitSubmission.create({
      data: {
        reservationId,
        userId: x.user.id,
        signatureName,
        signatureKey,
        generalComment: (input.generalComment ?? "").trim().slice(0, 2000) || null,
      },
    });
  } catch {
    return { ok: false, error: "L'état des lieux de sortie a déjà été validé." };
  }
  const anomalies = await prisma.anomaly.count({ where: { reservationId, phase: "sortie" } });
  notify(anomalies > 0 ? ["sorties", "anomalies"] : "sorties", {
    title:
      anomalies > 0
        ? `État des lieux de sortie : ${anomalies} anomalie${anomalies > 1 ? "s" : ""}`
        : "État des lieux de sortie à clôturer",
    body: `${signatureName} a terminé la sortie du ${x.r.checkOut.toLocaleDateString("fr-BE", { day: "numeric", month: "long", timeZone: "UTC" })}. À relire et clôturer.`,
    url: `/proprio/etats-des-lieux/${reservationId}`,
    tag: `sortie-${reservationId}`,
  });
  revalidatePath("/menage");
  revalidatePath(`/menage/sorties/${reservationId}`);
  revalidatePath(`/proprio/reservations/${reservationId}`);
  revalidatePath("/proprio", "layout");
  return { ok: true };
}
