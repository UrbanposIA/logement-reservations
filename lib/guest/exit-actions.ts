"use server";

// Actions de l'état des lieux de sortie, faites par la personne du ménage (ou le propriétaire).

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireCleaner } from "@/lib/auth";
import { exitOpensAt } from "@/lib/guest/exit-rules";
import {
  addPhotoFor,
  markCategoryOkFor,
  remainingCount,
  removePhotoFor,
  saveCheckFor,
  type CheckInput,
  type Result,
} from "@/lib/guest/inspection";

const NOT_AVAILABLE = { ok: false as const, error: "Cet état des lieux de sortie n'est pas disponible." };

async function exitReservation(reservationId: number) {
  const user = await requireCleaner();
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

export async function submitExit(reservationId: number, input: { generalComment?: string }): Promise<Result> {
  const x = await exitReservation(reservationId);
  if (!x) return NOT_AVAILABLE;

  const left = await remainingCount("sortie", x.r);
  if (left > 0) return { ok: false, error: `Il reste ${left} élément(s) à vérifier.` };

  try {
    await prisma.exitSubmission.create({
      data: {
        reservationId,
        userId: x.user.id,
        generalComment: (input.generalComment ?? "").trim().slice(0, 2000) || null,
      },
    });
  } catch {
    return { ok: false, error: "L'état des lieux de sortie a déjà été validé." };
  }
  revalidatePath("/menage");
  revalidatePath(`/menage/sorties/${reservationId}`);
  revalidatePath(`/proprio/reservations/${reservationId}`);
  return { ok: true };
}
