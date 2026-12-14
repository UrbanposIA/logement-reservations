export function clientName(c: { firstName: string; lastName: string }) {
  return [c.firstName, c.lastName].filter(Boolean).join(" ");
}

export const STATUS_LABEL: Record<string, string> = {
  confirmee: "Confirmée",
  option: "Option",
  annulee: "Annulée",
};

export const STATUS_STYLE: Record<string, string> = {
  confirmee: "bg-teal-600 text-white",
  option: "bg-amber-300 text-amber-950",
  annulee: "bg-stone-200 text-stone-500 line-through",
};

export const STATUS_BADGE: Record<string, string> = {
  confirmee: "bg-teal-50 text-teal-800 ring-teal-200",
  option: "bg-amber-50 text-amber-800 ring-amber-200",
  annulee: "bg-stone-100 text-stone-500 ring-stone-200",
};

export function guests(r: { adults: number; children: number }) {
  const a = `${r.adults} adulte${r.adults > 1 ? "s" : ""}`;
  return r.children ? `${a}, ${r.children} enfant${r.children > 1 ? "s" : ""}` : a;
}
