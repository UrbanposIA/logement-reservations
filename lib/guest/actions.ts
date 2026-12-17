"use server";

// Actions appelées depuis la page client /s/[token].
// Chaque action revérifie le lien : token valide, réservation non annulée, fenêtre ouverte.

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { notify, shorten } from "@/lib/push";
import { clientName } from "@/lib/format";
import { findReservationByToken } from "@/lib/access";
import { todayUTC } from "@/lib/dates";
import { saveSignature, signatureError } from "@/lib/signature";
import {
  addPhotoFor,
  markCategoryOkFor,
  remainingCount,
  removePhotoFor,
  saveCheckFor,
  type CheckInput,
  type Result,
} from "@/lib/guest/inspection";

const CLOSED = { ok: false as const, error: "Ce lien n'est plus actif." };

async function openReservation(token: string) {
  const access = await findReservationByToken(token);
  if (!access || !access.open) return null;
  return access.reservation;
}

export async function saveCheck(token: string, input: CheckInput): Promise<Result> {
  const r = await openReservation(token);
  return r ? saveCheckFor("entree", r, input, null) : CLOSED;
}

/** Marque OK tous les éléments d'une catégorie qui n'ont pas encore de statut. */
export async function markCategoryOk(token: string, category: string): Promise<Result> {
  const r = await openReservation(token);
  return r ? markCategoryOkFor("entree", r, category, null) : CLOSED;
}

export async function uploadEntryPhoto(token: string, fd: FormData) {
  const r = await openReservation(token);
  return r ? addPhotoFor("entree", r, fd, null) : CLOSED;
}

export async function deleteEntryPhoto(token: string, photoId: number): Promise<Result> {
  const r = await openReservation(token);
  return r ? removePhotoFor("entree", r, photoId) : CLOSED;
}

export async function submitInventory(
  token: string,
  input: { signatureName: string; signature: string; generalComment?: string },
): Promise<Result> {
  const r = await openReservation(token);
  if (!r) return CLOSED;

  const signatureName = input.signatureName.trim().slice(0, 120);
  if (signatureName.length < 2) return { ok: false, error: "Indiquez votre nom pour valider." };
  const sigErr = signatureError(input.signature);
  if (sigErr) return { ok: false, error: sigErr };

  const left = await remainingCount("entree", r);
  if (left > 0) return { ok: false, error: `Il reste ${left} élément(s) à vérifier.` };
  if (await prisma.inventorySubmission.findUnique({ where: { reservationId: r.id }, select: { id: true } })) {
    return { ok: false, error: "L'état des lieux a déjà été validé." };
  }

  let signatureKey: string;
  try {
    signatureKey = await saveSignature(input.signature, `reservations/${r.id}/signatures`);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Signature impossible à enregistrer." };
  }
  try {
    await prisma.inventorySubmission.create({
      data: {
        reservationId: r.id,
        signatureName,
        signatureKey,
        generalComment: (input.generalComment ?? "").trim().slice(0, 2000) || null,
      },
    });
  } catch {
    return { ok: false, error: "L'état des lieux a déjà été validé." };
  }
  const anomalies = await prisma.anomaly.count({ where: { reservationId: r.id, phase: "entree" } });
  if (anomalies > 0) {
    notify("anomalies", {
      title: `État des lieux d'entrée : ${anomalies} anomalie${anomalies > 1 ? "s" : ""}`,
      body: `${clientName(r.client)} a signé son état des lieux d'entrée.`,
      url: `/proprio/etats-des-lieux/${r.id}`,
      tag: `entree-${r.id}`,
    });
  }
  revalidatePath(`/s/${token}`);
  return { ok: true };
}

export async function sendGuestMessage(token: string, body: string): Promise<Result> {
  const r = await openReservation(token);
  if (!r) return CLOSED;

  const text = body.trim().slice(0, 2000);
  if (!text) return { ok: false, error: "Votre message est vide." };

  // Limite simple contre l'abus : 20 messages par heure et par réservation.
  const recent = await prisma.guestMessage.count({
    where: { reservationId: r.id, fromOwner: false, createdAt: { gte: new Date(Date.now() - 3600_000) } },
  });
  if (recent >= 20) return { ok: false, error: "Trop de messages envoyés, réessayez dans un moment." };

  await prisma.guestMessage.create({ data: { reservationId: r.id, body: text } });
  notify("messages", {
    title: `Message de ${clientName(r.client)}`,
    body: shorten(text),
    url: "/proprio/messages",
    cleanerUrl: "/menage/messages",
    tag: `message-${r.id}`,
  });
  revalidatePath(`/s/${token}`);
  return { ok: true };
}

/** Le client a vu les réponses du propriétaire. */
export async function markOwnerRepliesRead(token: string): Promise<void> {
  const r = await openReservation(token);
  if (!r) return;
  await prisma.guestMessage.updateMany({
    where: { reservationId: r.id, fromOwner: true, readAt: null },
    data: { readAt: new Date() },
  });
}

export type PreArrivalInput = { arrivalTime: string; guestCount: string; vehiclePlate: string; guestRequests: string };

/** Petit formulaire « avant l'arrivée » : modifiable jusqu'à la fin du jour d'arrivée. */
export async function savePreArrival(token: string, input: PreArrivalInput): Promise<Result> {
  const r = await openReservation(token);
  if (!r) return CLOSED;
  if (todayUTC() > r.checkIn) return { ok: false, error: "Ce formulaire n'est plus modifiable." };

  const arrivalTime = String(input.arrivalTime ?? "").trim();
  if (arrivalTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(arrivalTime)) return { ok: false, error: "time" };
  const rawCount = String(input.guestCount ?? "").trim();
  const guestCount = rawCount ? Number.parseInt(rawCount, 10) : null;
  if (guestCount != null && !(guestCount >= 1 && guestCount <= 50)) return { ok: false, error: "guests" };

  const first = !r.preArrivalAt;
  await prisma.reservation.update({
    where: { id: r.id },
    data: {
      arrivalTime,
      guestCount,
      vehiclePlate: String(input.vehiclePlate ?? "").trim().toUpperCase().slice(0, 20),
      guestRequests: String(input.guestRequests ?? "").trim().slice(0, 2000),
      preArrivalAt: new Date(),
    },
  });
  notify("messages", {
    title: `${first ? "Arrivée prévue" : "Arrivée mise à jour"} : ${clientName(r.client)}`,
    body: [arrivalTime && `vers ${arrivalTime}`, guestCount && `${guestCount} pers.`].filter(Boolean).join(", ") || "Formulaire avant l'arrivée rempli.",
    url: `/proprio/reservations/${r.id}`,
    tag: `arrivee-${r.id}`,
  });
  revalidatePath(`/s/${token}`);
  revalidatePath(`/proprio/reservations/${r.id}`);
  return { ok: true };
}
