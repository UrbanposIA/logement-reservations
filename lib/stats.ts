import "server-only";
import { prisma } from "@/lib/db";
import { DAY_MS } from "@/lib/dates";
import { PAYMENT_KINDS, type PaymentKind } from "@/lib/money";

// Statistiques simples par mois : nuits réservées, taux d'occupation, revenus.
// - Réservations annulées exclues ; les options sont comptées à part (optionCents).
// - Revenus : montant total du séjour réparti au prorata des nuits de chaque mois.
// - Encaissé : acomptes + soldes − remboursements, au mois du paiement (la caution n'est pas un revenu).

export type MonthStats = {
  month: number; // 0-11
  days: number; // jours du mois × logements
  nights: number;
  pricedNights: number; // nuits des séjours dont le montant est connu
  revenueCents: number;
  optionCents: number;
  cashCents: number;
};

const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0)) / DAY_MS;

export async function yearStats(year: number, propertyIds: number[]) {
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  const [reservations, payments] = await Promise.all([
    prisma.reservation.findMany({
      where: { propertyId: { in: propertyIds }, status: { not: "annulee" }, checkIn: { lt: new Date(end) }, checkOut: { gt: new Date(start) } },
      select: { id: true, propertyId: true, checkIn: true, checkOut: true, totalCents: true, status: true, client: { select: { firstName: true, lastName: true } } },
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
      }),
      { days: 0, nights: 0, pricedNights: 0, revenueCents: 0, optionCents: 0, cashCents: 0 },
    );

  return {
    months,
    total: sum(months),
    stays: reservations.length,
    missingAmount: reservations.filter((r) => r.totalCents == null),
    byProperty: [...byProperty.entries()].map(([id, list]) => ({ id, total: sum(list) })),
  };
}
