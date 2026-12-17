import "server-only";
import { prisma } from "@/lib/db";

// Passages de sociétés externes (pisciniste, électricien, plombier…), page /proprio/menage?vue=externes.

export { TRADES, tradeOf } from "@/lib/trades";

export type VisitRow = Awaited<ReturnType<typeof loadVisits>>[number];

/**
 * Passages de `from` à `to` inclus, avec le séjour en cours ce jour-là (pour prévenir le client
 * ou éviter de déranger) dans le même logement.
 */
export async function loadVisits(opts: { from: Date; to: Date; propertyId?: number | null; order?: "asc" | "desc"; take?: number }) {
  const visits = await prisma.externalVisit.findMany({
    where: { date: { gte: opts.from, lte: opts.to }, ...(opts.propertyId ? { propertyId: opts.propertyId } : {}) },
    include: { property: { select: { id: true, name: true } } },
    orderBy: [{ date: opts.order ?? "asc" }, { time: "asc" }],
    take: opts.take,
  });
  if (!visits.length) return [];
  const stays = await prisma.reservation.findMany({
    where: {
      propertyId: { in: [...new Set(visits.map((v) => v.propertyId))] },
      status: { not: "annulee" },
      checkIn: { lte: visits.reduce((m, v) => (v.date > m ? v.date : m), visits[0].date) },
      checkOut: { gte: visits.reduce((m, v) => (v.date < m ? v.date : m), visits[0].date) },
    },
    select: { id: true, propertyId: true, checkIn: true, checkOut: true, client: { select: { lastName: true } } },
  });
  return visits.map((v) => {
    // Occupé si un séjour couvre ce jour (jour de départ compris : les clients sont là le matin).
    const stay = stays.find((s) => s.propertyId === v.propertyId && s.checkIn <= v.date && v.date <= s.checkOut);
    return { ...v, stay: stay ? { id: stay.id, lastName: stay.client.lastName, checkOut: stay.checkOut } : null };
  });
}
