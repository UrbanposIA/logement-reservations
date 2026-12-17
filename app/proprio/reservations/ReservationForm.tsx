"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveReservation, type FormState } from "../actions";
import ClientFields from "../ClientFields";

type ClientOption = { id: number; label: string };
type PropertyOption = { id: number; label: string; deposit: string };

// Le choix du logement n'apparaît que s'il y en a plusieurs.
export default function ReservationForm({
  clients,
  properties,
  initial,
}: {
  clients: ClientOption[];
  properties: PropertyOption[];
  initial: Record<string, string>;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveReservation, {});
  const v = state.values ?? initial;
  const [mode, setMode] = useState<"existant" | "nouveau">(
    (v.clientMode as "existant" | "nouveau") ?? (clients.length === 0 ? "nouveau" : "existant"),
  );
  const [checkIn, setCheckIn] = useState(v.checkIn ?? "");
  const [owner, setOwner] = useState(v.ownerStay === "1");
  const [propertyId, setPropertyId] = useState(v.propertyId ?? String(properties[0]?.id ?? ""));
  // Caution par défaut : celle du logement choisi (Paramètres).
  const depositHint = properties.find((p) => String(p.id) === propertyId)?.deposit ?? "";

  return (
    <form key={state.n ?? 0} action={action} className="space-y-6">
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="clientMode" value={mode} />

      <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Client</h2>
          <div className="inline-flex rounded-lg border border-stone-300 p-0.5 text-sm">
            {(["existant", "nouveau"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                disabled={m === "existant" && clients.length === 0}
                className={`rounded-md px-3 py-1 ${mode === m ? "bg-teal-700 text-white" : "text-stone-600"} disabled:opacity-40`}
              >
                {m === "existant" ? "Client existant" : "Nouveau client"}
              </button>
            ))}
          </div>
        </div>
        {mode === "existant" ? (
          <div>
            <label className="label" htmlFor="clientId">Fiche client</label>
            <select id="clientId" name="clientId" defaultValue={v.clientId ?? ""} className="input" required>
              <option value="" disabled>Choisir un client…</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
        ) : (
          <>
            <p className="text-sm text-stone-500">Une fiche client sera créée et pourra être réutilisée pour ses prochains séjours.</p>
            <ClientFields prefix="client_" v={v} />
          </>
        )}
      </section>

      <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Séjour</h2>
          <button
            type="button"
            role="switch"
            aria-checked={owner}
            onClick={() => setOwner(!owner)}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium ring-1 transition ${owner ? "bg-violet-600 text-white ring-violet-600" : "bg-white text-stone-700 ring-stone-300 hover:ring-violet-400"}`}
          >
            <span className={`h-3 w-3 rounded-full ${owner ? "bg-white" : "bg-violet-500"}`} aria-hidden />
            Occupation propriétaire
          </button>
        </div>
        {owner && (
          <p className="rounded-lg bg-violet-50 px-3 py-2 text-sm text-violet-900">
            Séjour du propriétaire ou de ses proches : total à 0 €, pas de caution, compté à part dans les statistiques (hors revenus et taux d&apos;occupation).
          </p>
        )}
        <input type="hidden" name="ownerStay" value={owner ? "1" : ""} />
        <div className="grid gap-4 sm:grid-cols-2">
          {properties.length > 1 ? (
            <div className="sm:col-span-2">
              <label className="label" htmlFor="propertyId">Logement *</label>
              <select id="propertyId" name="propertyId" value={propertyId} onChange={(e) => setPropertyId(e.target.value)} className="input" required>
                {properties.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            </div>
          ) : (
            <input type="hidden" name="propertyId" value={properties[0]?.id ?? ""} />
          )}
          <div>
            <label className="label" htmlFor="checkIn">Arrivée *</label>
            <input id="checkIn" name="checkIn" type="date" required value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="checkOut">Départ *</label>
            <input id="checkOut" name="checkOut" type="date" required min={checkIn || undefined} defaultValue={v.checkOut} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="adults">Adultes</label>
            <input id="adults" name="adults" type="number" min={0} max={50} defaultValue={v.adults ?? "2"} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="children">Enfants</label>
            <input id="children" name="children" type="number" min={0} max={50} defaultValue={v.children ?? "0"} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="status">Statut</label>
            <select id="status" name="status" defaultValue={v.status ?? "confirmee"} className="input">
              <option value="confirmee">Confirmée</option>
              <option value="option">Option (pas encore confirmée)</option>
              <option value="annulee">Annulée</option>
            </select>
          </div>
          {!owner && (
            <>
          <div>
            <label className="label" htmlFor="total">Montant total du séjour (€)</label>
            <input id="total" name="total" inputMode="decimal" defaultValue={v.total} placeholder="ex. 1250" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="deposit">Caution demandée (€)</label>
            <input id="deposit" name="deposit" inputMode="decimal" defaultValue={v.deposit} placeholder={depositHint || "ex. 500"} className="input" />
            <p className="mt-1 text-xs text-stone-500">Vide : montant de Paramètres{depositHint ? ` (${depositHint})` : ""}.</p>
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="price">Détail du prix (facultatif)</label>
            <input id="price" name="price" maxLength={200} defaultValue={v.price} placeholder="ex. 2350 € + 15 € wifi, ménage inclus" className="input" />
          </div>
            </>
          )}
          <div className="sm:col-span-2">
            <label className="label" htmlFor="accessCode">Code d&apos;accès propre à ce séjour (facultatif)</label>
            <input id="accessCode" name="accessCode" maxLength={500} defaultValue={v.accessCode} placeholder="Vide : code du logement (Paramètres)" className="input" />
            <p className="mt-1 text-xs text-stone-500">Montré au client sur sa page seulement à partir du jour d&apos;arrivée (réglable dans Paramètres).</p>
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="notes">Notes privées</label>
            <textarea id="notes" name="notes" rows={3} defaultValue={v.notes} className="input" placeholder="Remarques pour vous seul (jamais visibles par le client)" />
          </div>
        </div>
      </section>

      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <div className="flex gap-3">
        <button disabled={pending} className="btn-primary">{pending ? "Enregistrement…" : initial.id ? "Enregistrer" : "Créer la réservation"}</button>
        <Link href={initial.id ? `/proprio/reservations/${initial.id}` : "/proprio"} className="btn-secondary">Annuler</Link>
      </div>
    </form>
  );
}
