import { addDays, todayUTC } from "@/lib/dates";

// Code d'accès (boîte à clés, porte) : celui de la réservation, sinon celui du logement.
// Montré au client à partir du jour d'arrivée (ou N jours avant, réglé par logement),
// jusqu'à la fin du jour de départ. Jamais pour une réservation annulée.

type R = {
  accessCode: string;
  checkIn: Date;
  checkOut: Date;
  status?: string;
  property: { accessCode: string; accessCodeDaysBefore: number };
};

export const accessCodeOf = (r: R) => (r.accessCode.trim() || r.property.accessCode.trim());

export const accessCodeFrom = (r: R) => addDays(r.checkIn, -Math.max(0, r.property.accessCodeDaysBefore));

/** "visible" : on montre le code ; "plus_tard" : on dit quand ; null : rien à montrer. */
export function accessCodeState(r: R, today = todayUTC()): "visible" | "plus_tard" | null {
  if (!accessCodeOf(r) || r.status === "annulee") return null;
  if (today < accessCodeFrom(r)) return "plus_tard";
  if (today > r.checkOut) return null;
  return "visible";
}
