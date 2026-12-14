import { prisma } from "@/lib/db";
import { addDays } from "@/lib/dates";

// HYPOTHÈSE : le lien client s'ouvre 2 jours avant l'arrivée et se ferme
// 1 jour après le départ. Une réservation annulée n'a jamais d'accès.
export const ACCESS_DAYS_BEFORE = 2;
export const ACCESS_DAYS_AFTER = 1;

export function accessWindow(r: { checkIn: Date; checkOut: Date }) {
  return {
    opensAt: addDays(r.checkIn, -ACCESS_DAYS_BEFORE),
    closesAt: addDays(r.checkOut, ACCESS_DAYS_AFTER + 1), // fin de la journée J+1
  };
}

export type AccessState = "ouvert" | "pas_encore" | "expire" | "annule";

export function accessState(r: { checkIn: Date; checkOut: Date; status: string }, now = new Date()): AccessState {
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
    include: { client: true },
  });
  if (!reservation) return null;
  const { opensAt, closesAt } = accessWindow(reservation);
  const state = accessState(reservation);
  return { reservation, client: reservation.client, open: state === "ouvert", state, opensAt, closesAt };
}
