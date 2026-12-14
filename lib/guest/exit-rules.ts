import { addDays } from "@/lib/dates";

// HYPOTHÈSE : l'état des lieux de sortie est possible à partir de la veille du départ,
// sans limite après (le ménage peut passer quelques jours plus tard).
export const EXIT_DAYS_BEFORE = 1;

export function exitOpensAt(r: { checkOut: Date }) {
  return addDays(r.checkOut, -EXIT_DAYS_BEFORE);
}
