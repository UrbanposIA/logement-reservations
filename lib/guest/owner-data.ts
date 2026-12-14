import "server-only";
import { prisma } from "@/lib/db";

/** Nombre de messages clients non lus, pour un badge dans la navigation propriétaire. */
export function countUnreadGuestMessages() {
  return prisma.guestMessage.count({ where: { fromOwner: false, readAt: null } });
}

/** Conversations groupées par réservation, les plus récentes d'abord. */
export async function getConversations() {
  const reservations = await prisma.reservation.findMany({
    where: { guestMessages: { some: {} } },
    include: {
      client: true,
      guestMessages: { orderBy: { createdAt: "asc" } },
    },
  });
  return reservations
    .map((r) => ({
      reservation: r,
      unread: r.guestMessages.filter((m) => !m.fromOwner && !m.readAt).length,
      last: r.guestMessages[r.guestMessages.length - 1]!.createdAt,
    }))
    .sort((a, b) => b.unread - a.unread || b.last.getTime() - a.last.getTime());
}

export async function getReservationGuestActivity(reservationId: number) {
  const [items, checks, submission, messages] = await Promise.all([
    prisma.inventoryItem.count({ where: { active: true } }),
    prisma.inventoryCheck.findMany({
      where: { reservationId },
      include: { item: true },
      orderBy: [{ item: { category: "asc" } }, { item: { order: "asc" } }],
    }),
    prisma.inventorySubmission.findUnique({ where: { reservationId } }),
    prisma.guestMessage.findMany({ where: { reservationId }, orderBy: { createdAt: "asc" } }),
  ]);
  return { itemCount: items, checks, submission, messages };
}
