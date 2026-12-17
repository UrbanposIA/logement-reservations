import "server-only";
import { prisma } from "@/lib/db";
import { getPhotos } from "@/lib/guest/data";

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
      property: { select: { name: true } },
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
  const reservation = await prisma.reservation.findUnique({ where: { id: reservationId }, select: { propertyId: true } });
  const propertyId = reservation?.propertyId ?? -1;
  const itemOrder = [{ item: { category: "asc" as const } }, { item: { order: "asc" as const } }];
  const [itemCount, checks, submission, messages, exitChecks, exitSubmission, entryPhotos, exitPhotos] =
    await Promise.all([
      prisma.inventoryItem.count({ where: { propertyId, active: true } }),
      prisma.inventoryCheck.findMany({ where: { reservationId }, include: { item: true }, orderBy: itemOrder }),
      prisma.inventorySubmission.findUnique({ where: { reservationId } }),
      prisma.guestMessage.findMany({ where: { reservationId }, orderBy: { createdAt: "asc" } }),
      prisma.exitCheck.findMany({ where: { reservationId }, include: { item: true }, orderBy: itemOrder }),
      prisma.exitSubmission.findUnique({ where: { reservationId }, include: { user: true } }),
      getPhotos(reservationId, "entree"),
      getPhotos(reservationId, "sortie"),
    ]);
  return { itemCount, checks, submission, messages, exitChecks, exitSubmission, entryPhotos, exitPhotos };
}
