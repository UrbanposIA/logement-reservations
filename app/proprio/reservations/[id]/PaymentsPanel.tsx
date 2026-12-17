import Link from "next/link";
import { prisma } from "@/lib/db";
import { formatDayShort, toDayString, todayUTC } from "@/lib/dates";
import { centsToInput, euros, moneySummary, PAYMENT_KINDS, PAYMENT_METHODS, type PaymentKind } from "@/lib/money";
import { addPayment, deletePayment } from "../payment-actions";
import ConfirmButton from "../../ConfirmButton";

type R = { id: number; totalCents: number | null; depositCents: number | null; price: string; property: { depositAmount: string } };

/** Fiche réservation : montant, acomptes et soldes reçus, reste dû, caution. */
export async function PaymentsPanel({ r, error }: { r: R; error?: boolean }) {
  const [payments, exitAnomalies] = await Promise.all([
    prisma.payment.findMany({ where: { reservationId: r.id }, orderBy: [{ date: "asc" }, { id: "asc" }] }),
    prisma.anomaly.count({ where: { reservationId: r.id, phase: "sortie" } }),
  ]);
  const m = moneySummary(r, payments, r.property.depositAmount);

  // Ce que l'on proposera d'ajouter : acompte, puis solde du reste dû, puis la caution.
  let nextKind: PaymentKind = "acompte";
  let nextAmount: number | null = null;
  if (m.paid > 0 && m.due != null && m.due > 0) [nextKind, nextAmount] = ["solde", m.due];
  else if (m.due != null && m.due <= 0 && m.depositState === "attendue") [nextKind, nextAmount] = ["caution_recue", m.depositExpected];
  else if (m.depositState === "recue") [nextKind, nextAmount] = ["caution_restituee", m.depositHeld];

  const DEPOSIT_TEXT = {
    aucune: "Pas de caution prévue.",
    attendue: `${euros(m.depositExpected ?? 0)} attendus, pas encore reçus.`,
    recue: `${euros(m.depositHeld)} en dépôt.`,
    soldee:
      m.depositRetained > 0
        ? `Clôturée : ${euros(m.depositRetained)} retenus${m.depositReturned ? `, ${euros(m.depositReturned)} restitués` : ""}.`
        : `Restituée (${euros(m.depositReturned)}).`,
  };

  return (
    <section id="paiements" className="card scroll-mt-4 space-y-4">
      <h2 className="font-semibold">Paiements et caution</h2>

      <div className="grid gap-3 text-sm sm:grid-cols-3">
        <Tile label="Montant total">
          {r.totalCents != null ? (
            euros(r.totalCents)
          ) : (
            <Link href={`/proprio/reservations/${r.id}/modifier`} className="text-base font-normal text-teal-700 hover:underline">
              À indiquer
            </Link>
          )}
          {r.price && <span className="mt-0.5 block text-xs font-normal text-stone-500">{r.price}</span>}
        </Tile>
        <Tile label="Reçu">{euros(m.paid)}</Tile>
        <Tile label="Reste dû" tone={m.due == null ? undefined : m.due > 0 ? "due" : "ok"}>
          {m.due == null ? "–" : m.due > 0 ? euros(m.due) : m.due < 0 ? `Trop-perçu ${euros(-m.due)}` : "Payé"}
        </Tile>
      </div>

      <div className={`rounded-xl p-3 text-sm ${m.depositState === "recue" ? "bg-amber-50 text-amber-950" : "bg-stone-50 text-stone-700"}`}>
        <span className="font-medium">Caution : </span>
        {DEPOSIT_TEXT[m.depositState]}
        {m.depositState === "recue" && (
          <span className="block">
            {exitAnomalies > 0 ? (
              <>
                {exitAnomalies} anomalie{exitAnomalies > 1 ? "s" : ""} à l&apos;état des lieux de sortie :{" "}
                <Link href={`/proprio/etats-des-lieux/${r.id}`} className="text-teal-700 underline">voir avant de restituer</Link>.
              </>
            ) : (
              "Aucune anomalie à l'état des lieux de sortie pour l'instant."
            )}
          </span>
        )}
      </div>

      {payments.length > 0 && (
        <ul className="divide-y divide-stone-100 text-sm">
          {payments.map((p) => {
            const k = PAYMENT_KINDS[p.kind as PaymentKind];
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                <span className="w-16 text-stone-500">{formatDayShort(p.date)}</span>
                <span className="font-medium">{k?.label ?? p.kind}</span>
                {p.method && <span className="text-stone-500">{PAYMENT_METHODS[p.method] ?? p.method}</span>}
                {p.note && <span className="text-stone-500">· {p.note}</span>}
                <span className={`ml-auto tabular-nums ${k && k.sign < 0 ? "text-stone-500" : ""}`}>
                  {k && k.sign < 0 ? "− " : ""}
                  {euros(p.amountCents)}
                </span>
                <form action={deletePayment.bind(null, r.id, p.id)}>
                  <ConfirmButton className="rounded px-1.5 text-stone-400 hover:bg-stone-100 hover:text-red-700" message="Supprimer cette ligne ?">
                    <span aria-label="Supprimer">×</span>
                  </ConfirmButton>
                </form>
              </li>
            );
          })}
        </ul>
      )}

      <details className="rounded-xl border border-stone-200" open={payments.length === 0 || error}>
        <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-teal-800">+ Ajouter un paiement ou un mouvement de caution</summary>
        <form action={addPayment.bind(null, r.id)} className="grid gap-3 border-t border-stone-100 p-3 text-sm sm:grid-cols-2">
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700 sm:col-span-2">Indiquez un type, un montant et une date.</p>}
          <label>
            <span className="label">Type</span>
            <select name="kind" defaultValue={nextKind} className="input">
              {Object.entries(PAYMENT_KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
          <label>
            <span className="label">Montant (€)</span>
            <input name="amount" inputMode="decimal" required defaultValue={centsToInput(nextAmount)} className="input" />
          </label>
          <label>
            <span className="label">Date</span>
            <input name="date" type="date" required defaultValue={toDayString(todayUTC())} className="input" />
          </label>
          <label>
            <span className="label">Moyen</span>
            <select name="method" defaultValue="virement" className="input">
              {Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="sm:col-span-2">
            <span className="label">Note (facultatif)</span>
            <input name="note" maxLength={500} placeholder="ex. retenue pour verre cassé" className="input" />
          </label>
          <div className="sm:col-span-2">
            <button className="btn-primary">Ajouter</button>
          </div>
        </form>
      </details>
    </section>
  );
}

function Tile({ label, tone, children }: { label: string; tone?: "due" | "ok"; children: React.ReactNode }) {
  const cls = tone === "due" ? "bg-rose-50 text-rose-900" : tone === "ok" ? "bg-emerald-50 text-emerald-900" : "bg-stone-50";
  return (
    <div className={`rounded-xl p-3 ${cls}`}>
      <div className="text-xs text-stone-500">{label}</div>
      <div className="mt-0.5 text-lg font-semibold tabular-nums">{children}</div>
    </div>
  );
}
