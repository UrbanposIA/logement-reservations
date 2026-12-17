export function clientName(c: { firstName: string; lastName: string }) {
  return [c.firstName, c.lastName].filter(Boolean).join(" ");
}

export const STATUS_LABEL: Record<string, string> = {
  confirmee: "Confirmée",
  option: "Option",
  annulee: "Annulée",
  proprio: "Occupation propriétaire",
};

export const STATUS_STYLE: Record<string, string> = {
  confirmee: "bg-teal-600 text-white",
  option: "bg-amber-300 text-amber-950",
  annulee: "bg-stone-200 text-stone-500 line-through",
  proprio: "bg-violet-500 text-white",
};

export const STATUS_BADGE: Record<string, string> = {
  confirmee: "bg-teal-50 text-teal-800 ring-teal-200",
  option: "bg-amber-50 text-amber-800 ring-amber-200",
  annulee: "bg-stone-100 text-stone-500 ring-stone-200",
  proprio: "bg-violet-50 text-violet-800 ring-violet-200",
};

/** Statut affiché : une occupation propriétaire (non annulée) a sa propre étiquette et sa couleur. */
export function shownStatus(r: { status: string; ownerStay?: boolean }) {
  return r.ownerStay && r.status !== "annulee" ? "proprio" : r.status;
}

export function guests(r: { adults: number; children: number }) {
  const a = `${r.adults} adulte${r.adults > 1 ? "s" : ""}`;
  return r.children ? `${a}, ${r.children} enfant${r.children > 1 ? "s" : ""}` : a;
}
