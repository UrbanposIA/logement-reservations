import "server-only";
import { prisma } from "@/lib/db";
import { DAY_MS } from "@/lib/dates";
import { PAYMENT_KINDS, type PaymentKind } from "@/lib/money";

// Statistiques simples par mois : nuits réservées, taux d'occupation, revenus.
// - Réservations annulées exclues ; les options sont comptées à part (optionCents).
// - Revenus : montant total du séjour réparti au prorata des nuits de chaque mois.
// - Encaissé : acomptes + soldes − remboursements, au mois du paiement (la caution n'est pas un revenu).
// - Occupation propriétaire : hors nuits, revenus et taux ; comptée à part (ownerNights).

export type MonthStats = {
  month: number; // 0-11
  days: number; // jours du mois × logements
  nights: number;
  pricedNights: number; // nuits des séjours dont le montant est connu
  revenueCents: number;
  optionCents: number;
  cashCents: number;
  ownerNights: number;
};

const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0)) / DAY_MS;

export async function yearStats(year: number, propertyIds: number[]) {
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  const [reservations, payments] = await Promise.all([
    prisma.reservation.findMany({
      where: { propertyId: { in: propertyIds }, status: { not: "annulee" }, checkIn: { lt: new Date(end) }, checkOut: { gt: new Date(start) } },
      select: { id: true, propertyId: true, checkIn: true, checkOut: true, totalCents: true, status: true, ownerStay: true, client: { select: { firstName: true, lastName: true } } },
      orderBy: { checkIn: "asc" },
    }),
    prisma.payment.findMany({
      where: { reservation: { propertyId: { in: propertyIds } }, date: { gte: new Date(start), lt: new Date(end) } },
      select: { kind: true, amountCents: true, date: true, reservation: { select: { propertyId: true } } },
    }),
  ]);

  const emptyMonths = (n: number): MonthStats[] =>
    Array.from({ length: 12 }, (_, m) => ({
      month: m,
      days: Math.round((Date.UTC(year, m + 1, 1) - Date.UTC(year, m, 1)) / DAY_MS) * n,
      nights: 0,
      pricedNights: 0,
      revenueCents: 0,
      optionCents: 0,
      cashCents: 0,
      ownerNights: 0,
    }));

  const months = emptyMonths(propertyIds.length);
  const byProperty = new Map(propertyIds.map((id) => [id, emptyMonths(1)]));

  for (const r of reservations) {
    const total = r.checkOut.getTime() - r.checkIn.getTime();
    for (let m = 0; m < 12; m++) {
      const n = overlap(r.checkIn.getTime(), r.checkOut.getTime(), Date.UTC(year, m, 1), Date.UTC(year, m + 1, 1));
      if (!n) continue;
      const share = r.totalCents != null && total > 0 ? Math.round((r.totalCents * n * DAY_MS) / total) : 0;
      for (const target of [months[m], byProperty.get(r.propertyId)![m]]) {
        if (r.ownerStay) {
          target.ownerNights += n;
          continue;
        }
        target.nights += n;
        if (r.totalCents != null) target.pricedNights += n;
        target.revenueCents += share;
        if (r.status === "option") target.optionCents += share;
      }
    }
  }
  for (const p of payments) {
    const k = PAYMENT_KINDS[p.kind as PaymentKind];
    if (!k || k.deposit) continue;
    const m = p.date.getUTCMonth();
    months[m].cashCents += k.sign * p.amountCents;
    byProperty.get(p.reservation.propertyId)![m].cashCents += k.sign * p.amountCents;
  }

  const sum = (list: MonthStats[]) =>
    list.reduce(
      (t, x) => ({
        days: t.days + x.days,
        nights: t.nights + x.nights,
        pricedNights: t.pricedNights + x.pricedNights,
        revenueCents: t.revenueCents + x.revenueCents,
        optionCents: t.optionCents + x.optionCents,
        cashCents: t.cashCents + x.cashCents,
        ownerNights: t.ownerNights + x.ownerNights,
      }),
      { days: 0, nights: 0, pricedNights: 0, revenueCents: 0, optionCents: 0, cashCents: 0, ownerNights: 0 },
    );

  return {
    months,
    total: sum(months),
    stays: reservations.filter((r) => !r.ownerStay).length,
    ownerStays: reservations.filter((r) => r.ownerStay),
    missingAmount: reservations.filter((r) => !r.ownerStay && r.totalCents == null),
    byProperty: [...byProperty.entries()].map(([id, list]) => ({ id, total: sum(list) })),
  };
}

/** Nuits louées et nuits propriétaire par année civile (toutes les années), au total et par logement. */
export async function nightsByYear(propertyIds: number[]) {
  const stays = await prisma.reservation.findMany({
    where: { propertyId: { in: propertyIds }, status: { not: "annulee" } },
    select: { propertyId: true, checkIn: true, checkOut: true, ownerStay: true },
  });
  type N = { rented: number; owner: number };
  const years = new Map<number, N & { byProperty: Map<number, N> }>();
  for (const r of stays) {
    const y0 = r.checkIn.getUTCFullYear();
    const y1 = new Date(r.checkOut.getTime() - 1).getUTCFullYear();
    for (let y = y0; y <= y1; y++) {
      const n = overlap(r.checkIn.getTime(), r.checkOut.getTime(), Date.UTC(y, 0, 1), Date.UTC(y + 1, 0, 1));
      if (!n) continue;
      const e = years.get(y) ?? { rented: 0, owner: 0, byProperty: new Map<number, N>() };
      const p = e.byProperty.get(r.propertyId) ?? { rented: 0, owner: 0 };
      const k = r.ownerStay ? "owner" : "rented";
      e[k] += n;
      p[k] += n;
      e.byProperty.set(r.propertyId, p);
      years.set(y, e);
    }
  }
  return [...years.entries()].sort((a, b) => b[0] - a[0]).map(([year, e]) => ({ year, ...e }));
}
