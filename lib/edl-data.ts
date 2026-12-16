import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { photoUrls } from "@/lib/storage";

export type PhotoRef = { id: number; url: string };

/** Anomalies avec leurs photos (photos de l'élément pour cette phase, ou photos du signalement libre). */
export async function getAnomalies(where: Prisma.AnomalyWhereInput, take = 200) {
  const rows = await prisma.anomaly.findMany({
    where,
    include: {
      item: { select: { name: true, category: true, expectedQty: true } },
      reservation: { select: { id: true, checkIn: true, checkOut: true, client: true, property: { select: { name: true } } } },
      resolvedBy: { select: { name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
    take,
  });
  if (rows.length === 0) return [];
  const resIds = [...new Set(rows.map((a) => a.reservationId))];
  const [photos, entryChecks, exitChecks] = await Promise.all([
    prisma.inspectionPhoto.findMany({ where: { reservationId: { in: resIds } }, orderBy: { createdAt: "asc" } }),
    prisma.inventoryCheck.findMany({ where: { reservationId: { in: resIds } }, select: { reservationId: true, itemId: true, status: true, qty: true } }),
    prisma.exitCheck.findMany({ where: { reservationId: { in: resIds } }, select: { reservationId: true, itemId: true, qty: true } }),
  ]);
  const urls = await photoUrls(photos.map((p) => p.key));
  const entry = new Map(entryChecks.map((c) => [`${c.reservationId}:${c.itemId}`, c]));
  const exitQty = new Map(exitChecks.map((c) => [`${c.reservationId}:${c.itemId}`, c.qty]));

  return rows.map((a) => {
    const mine = photos.filter((p) =>
      a.itemId
        ? p.reservationId === a.reservationId && p.phase === a.phase && p.itemId === a.itemId
        : p.anomalyId === a.id,
    );
    const entryCheck = a.itemId ? entry.get(`${a.reservationId}:${a.itemId}`) : undefined;
    return {
      ...a,
      photos: mine.flatMap((p) => (urls.get(p.key) ? [{ id: p.id, url: urls.get(p.key)! }] : [])),
      qty: a.itemId ? (a.phase === "entree" ? entryCheck?.qty : exitQty.get(`${a.reservationId}:${a.itemId}`)) ?? null : null,
      /** Sortie : le client n'avait rien signalé à l'entrée pour cet élément. */
      newSinceEntry: a.phase === "sortie" && a.itemId != null && (!entryCheck || entryCheck.status === "ok"),
    };
  });
}

export type AnomalyView = Awaited<ReturnType<typeof getAnomalies>>[number];
