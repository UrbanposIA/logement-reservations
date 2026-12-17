"use client";

import { useState, useTransition } from "react";
import { savePreArrival, type PreArrivalInput } from "@/lib/guest/actions";
import { GUEST_TEXT, type Lang } from "@/lib/guest/i18n";

/** Page client : heure d'arrivée, nombre de personnes, véhicule, demandes. */
export function PreArrivalForm({
  token,
  lang,
  initial,
  sent,
  editable,
  readOnly,
}: {
  token: string;
  lang: Lang;
  initial: PreArrivalInput;
  sent: boolean;
  editable: boolean;
  readOnly: boolean;
}) {
  const t = GUEST_TEXT[lang].preArrival;
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const locked = readOnly || !editable;
  const field = "mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 disabled:bg-stone-50 disabled:text-stone-600";

  return (
    <section id="avant-arrivee" className="mb-10 scroll-mt-16 rounded-2xl border border-stone-200 bg-white p-4">
      <h2 className="text-lg font-semibold">{t.title}</h2>
      <p className="mt-1 text-sm text-stone-600">{sent ? (editable ? t.sent : t.closed) : t.intro}</p>
      <form
        className="mt-4 grid gap-3 text-sm sm:grid-cols-2"
        action={(fd) => {
          setDone(false);
          setError(null);
          startTransition(async () => {
            const res = await savePreArrival(token, {
              arrivalTime: String(fd.get("arrivalTime") ?? ""),
              guestCount: String(fd.get("guestCount") ?? ""),
              vehiclePlate: String(fd.get("vehiclePlate") ?? ""),
              guestRequests: String(fd.get("guestRequests") ?? ""),
            });
            if (res.ok) setDone(true);
            else setError(res.error === "time" ? t.badTime : res.error === "guests" ? t.badGuests : res.error);
          });
        }}
      >
        <label>
          <span className="text-stone-700">{t.arrivalTime}</span>
          <input type="time" name="arrivalTime" defaultValue={initial.arrivalTime} disabled={locked} className={field} />
        </label>
        <label>
          <span className="text-stone-700">{t.guests}</span>
          <input type="number" name="guestCount" min={1} max={50} defaultValue={initial.guestCount} disabled={locked} className={field} />
        </label>
        <label className="sm:col-span-2">
          <span className="text-stone-700">{t.plate}</span>
          <input name="vehiclePlate" maxLength={20} autoCapitalize="characters" defaultValue={initial.vehiclePlate} disabled={locked} className={`${field} uppercase`} />
        </label>
        <label className="sm:col-span-2">
          <span className="text-stone-700">{t.requests}</span>
          <textarea name="guestRequests" rows={3} maxLength={2000} placeholder={t.requestsPlaceholder} defaultValue={initial.guestRequests} disabled={locked} className={field} />
        </label>
        {!locked && (
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <button disabled={pending} className="rounded-full bg-stone-900 px-5 py-2 text-white hover:bg-stone-700 disabled:opacity-60">
              {pending ? t.saving : sent ? t.update : t.save}
            </button>
            {done && <span className="text-emerald-700">{t.saved}</span>}
            {error && <span className="text-rose-700">{error}</span>}
          </div>
        )}
      </form>
    </section>
  );
}
