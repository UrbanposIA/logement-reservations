"use server";

// Réponse aux messages des clients par l'équipe ménage (droit « messages » dans Paramètres).
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { hasPermission } from "@/lib/settings";

export async function cleanerReplyToGuest(fd: FormData) {
  if (!(await hasPermission("messages"))) return;
  const reservationId = Math.round(Number(fd.get("reservationId")));
  const body = String(fd.get("body") ?? "").trim().slice(0, 2000);
  if (!Number.isFinite(reservationId) || !reservationId || !body) return;
  if (!(await prisma.reservation.findUnique({ where: { id: reservationId }, select: { id: true } }))) return;
  // Le message part au nom du propriétaire, comme une réponse de sa part ; les messages du client deviennent lus.
  await prisma.$transaction([
    prisma.guestMessage.updateMany({ where: { reservationId, fromOwner: false, readAt: null }, data: { readAt: new Date() } }),
    prisma.guestMessage.create({ data: { reservationId, body, fromOwner: true } }),
  ]);
  revalidatePath("/menage/messages");
  revalidatePath("/proprio/messages");
}
