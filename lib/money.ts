// Montants en centimes d'euro (entiers), pour éviter les erreurs d'arrondi.

const fmt = new Intl.NumberFormat("fr-BE", { style: "currency", currency: "EUR" });
const fmtRound = new Intl.NumberFormat("fr-BE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

/** 123456 → « 1 234,56 € » (« 1 235 € » avec round). */
export function euros(cents: number, round = false): string {
  return (round ? fmtRound : fmt).format(cents / 100);
}

/**
 * Lit un montant saisi : « 1250 », « 1 250,50 », « 1.250,50 € », « 1250.5 ».
 * Renvoie des centimes, ou null si vide ou illisible.
 */
export function parseEuros(input: string | null | undefined): number | null {
  let s = String(input ?? "").replace(/[€\s\u00a0\u202f]|eur(os?)?/gi, "");
  if (!s) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, ""); // 1.250,50
  else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) s = s.replace(/,/g, ""); // 1,250.50
  s = s.replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const cents = Math.round(Number(s) * 100);
  return Number.isFinite(cents) && cents <= 100_000_000_00 ? cents : null;
}

/** Valeur pour un champ de formulaire : 125050 → « 1250,50 », 125000 → « 1250 ». */
export function centsToInput(cents: number | null | undefined): string {
  if (cents == null) return "";
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace(".", ",");
}

export const PAYMENT_KINDS = {
  acompte: { label: "Acompte", sign: 1, deposit: false },
  solde: { label: "Solde", sign: 1, deposit: false },
  remboursement: { label: "Remboursement au client", sign: -1, deposit: false },
  caution_recue: { label: "Caution reçue", sign: 1, deposit: true },
  caution_restituee: { label: "Caution restituée", sign: -1, deposit: true },
  caution_retenue: { label: "Caution retenue", sign: -1, deposit: true },
} as const;
export type PaymentKind = keyof typeof PAYMENT_KINDS;
export const isPaymentKind = (k: string): k is PaymentKind => k in PAYMENT_KINDS;

export const PAYMENT_METHODS: Record<string, string> = {
  virement: "Virement",
  especes: "Espèces",
  carte: "Carte",
  plateforme: "Plateforme (Airbnb, Booking…)",
  autre: "Autre",
};

type P = { kind: string; amountCents: number };

/** Résumé argent d'une réservation : payé, reste dû, état de la caution. */
export function moneySummary(r: { totalCents: number | null; depositCents: number | null }, payments: P[], propertyDeposit = "") {
  const sum = (k: PaymentKind) => payments.filter((p) => p.kind === k).reduce((s, p) => s + p.amountCents, 0);
  const paid = sum("acompte") + sum("solde") - sum("remboursement");
  const depositExpected = r.depositCents ?? parseEuros(propertyDeposit);
  const depositReceived = sum("caution_recue");
  const depositReturned = sum("caution_restituee");
  const depositRetained = sum("caution_retenue");
  const depositHeld = depositReceived - depositReturned - depositRetained;
  let depositState: "aucune" | "attendue" | "recue" | "soldee" = "aucune";
  if (depositReceived > 0) depositState = depositHeld > 0 ? "recue" : "soldee";
  else if (depositExpected) depositState = "attendue";
  return {
    paid,
    due: r.totalCents != null ? r.totalCents - paid : null,
    depositExpected,
    depositReceived,
    depositReturned,
    depositRetained,
    depositHeld,
    depositState,
  };
}
