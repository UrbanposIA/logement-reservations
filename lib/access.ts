import { prisma } from "@/lib/db";
import { addDays } from "@/lib/dates";

// Le lien client s'ouvre N jours avant l'arrivée et se ferme N jours après le départ.
// Réglable par logement dans Paramètres (Property.guestDaysBefore / guestDaysAfter).
// Une réservation annulée n'a jamais d'accès.
export const ACCESS_DAYS_BEFORE = 2;
export const ACCESS_DAYS_AFTER = 1;

export type AccessDays = { guestDaysBefore: number; guestDaysAfter: number };
type R = { checkIn: Date; checkOut: Date; property?: AccessDays | null };

export function accessDays(r: R) {
  return {
    before: r.property?.guestDaysBefore ?? ACCESS_DAYS_BEFORE,
    after: r.property?.guestDaysAfter ?? ACCESS_DAYS_AFTER,
  };
}

export function accessWindow(r: R) {
  const { before, after } = accessDays(r);
  return {
    opensAt: addDays(r.checkIn, -before),
    closesAt: addDays(r.checkOut, after + 1), // fin de la journée J+after
  };
}

export type AccessState = "ouvert" | "pas_encore" | "expire" | "annule";

export function accessState(r: R & { status: string }, now = new Date()): AccessState {
  if (r.status === "annulee") return "annule";
  const { opensAt, closesAt } = accessWindow(r);
  if (now < opensAt) return "pas_encore";
  if (now >= closesAt) return "expire";
  return "ouvert";
}

/**
 * Pour la page client /s/[token].
 * Renvoie null si le jeton n'existe pas. Sinon `open` indique si l'accès est actif.
 */
export async function findReservationByToken(token: string) {
  if (!token || token.length < 20 || token.length > 100) return null;
  const reservation = await prisma.reservation.findUnique({
    where: { accessToken: token },
    include: { client: true, property: { select: { name: true, address: true, guestDaysBefore: true, guestDaysAfter: true } } },
  });
  if (!reservation) return null;
  const { opensAt, closesAt } = accessWindow(reservation);
  const state = accessState(reservation);
  return { reservation, client: reservation.client, open: state === "ouvert", state, opensAt, closesAt, days: accessDays(reservation) };
}
