import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { listProperties } from "@/lib/properties";
import { todayUTC } from "@/lib/dates";
import { euros } from "@/lib/money";
import { ownerNightsByYear, yearStats } from "@/lib/stats";
import { formatDayShort } from "@/lib/dates";

export const metadata = { title: "Statistiques" };

const MONTHS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const pct = (nights: number, days: number) => (days ? Math.round((nights / days) * 100) : 0);

export default async function StatsPage({ searchParams }: PageProps<"/proprio/statistiques">) {
  await requireOwner();
  const sp = await searchParams;
  const thisYear = todayUTC().getUTCFullYear();
  const y = Number(sp.annee);
  const year = Number.isInteger(y) && y > 2000 && y < 2100 ? y : thisYear;
  const all = await listProperties();
  const chosen = all.find((p) => String(p.id) === sp.logement);
  const ids = chosen ? [chosen.id] : all.map((p) => p.id);
  const [s, ownerYears] = await Promise.all([yearStats(year, ids), ownerNightsByYear(ids)]);
  const hasOwner = s.total.ownerNights > 0;
  const href = (q: { annee?: number; logement?: number | null }) => {
    const a = q.annee ?? year;
    const l = q.logement === undefined ? chosen?.id : q.logement;
    return `/proprio/statistiques?annee=${a}${l ? `&logement=${l}` : ""}`;
  };
  const maxRevenue = Math.max(1, ...s.months.map((m) => m.revenueCents));
  const avg = s.total.pricedNights ? Math.round(s.total.revenueCents / s.total.pricedNights) : null;
  const currentMonth = year === thisYear ? todayUTC().getUTCMonth() : -1;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Statistiques</h1>
          <p className="mt-1 text-sm text-stone-600">Occupation et revenus par mois{chosen ? ` · ${chosen.name}` : all.length > 1 ? " · tous les logements" : ""}.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={href({ annee: year - 1 })} className="btn-secondary px-3" aria-label="Année précédente">←</Link>
          <span className="min-w-16 text-center text-lg font-semibold tabular-nums">{year}</span>
          <Link href={href({ annee: year + 1 })} className="btn-secondary px-3" aria-label="Année suivante">→</Link>
        </div>
      </div>

      {all.length > 1 && (
        <div className="flex flex-wrap gap-2 text-sm">
          {[{ id: null as number | null, name: "Tous" }, ...all].map((p) => (
            <Link
              key={p.id ?? "tous"}
              href={href({ logement: p.id })}
              className={`rounded-md px-3 py-1.5 ${(chosen?.id ?? null) === p.id ? "bg-stone-800 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"}`}
            >
              {p.name}
            </Link>
          ))}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-4">
        <Kpi label="Taux d'occupation" value={`${pct(s.total.nights, s.total.days)} %`} sub={`${s.total.nights} nuit${s.total.nights > 1 ? "s" : ""} sur ${s.total.days}`} />
        <Kpi label="Revenus des séjours" value={euros(s.total.revenueCents, true)} sub={s.total.optionCents ? `dont ${euros(s.total.optionCents, true)} en option` : `${s.stays} séjour${s.stays > 1 ? "s" : ""}`} />
        <Kpi label="Encaissé" value={euros(s.total.cashCents, true)} sub="acomptes et soldes reçus" />
        <Kpi label="Prix moyen par nuit" value={avg != null ? euros(avg, true) : "–"} sub="séjours dont le montant est connu" />
      </div>

      {s.missingAmount.length > 0 && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {s.missingAmount.length} séjour{s.missingAmount.length > 1 ? "s" : ""} sans montant total, non compté{s.missingAmount.length > 1 ? "s" : ""} dans les revenus :{" "}
          {s.missingAmount.map((r, i) => (
            <span key={r.id}>
              {i > 0 && ", "}
              <Link href={`/proprio/reservations/${r.id}/modifier`} className="underline">
                {[r.client.firstName, r.client.lastName].filter(Boolean).join(" ")}
              </Link>
            </span>
          ))}
          .
        </p>
      )}

      <section className="card overflow-x-auto p-0">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-2 font-medium">Mois</th>
              <th className="px-2 py-2 text-right font-medium">Nuits</th>
              <th className="px-2 py-2 font-medium">Occupation</th>
              <th className="px-2 py-2 text-right font-medium">Revenus</th>
              {hasOwner && <th className="px-2 py-2 text-right font-medium text-violet-700">Proprio</th>}
              <th className="px-4 py-2 text-right font-medium">Encaissé</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {s.months.map((m) => {
              const p = pct(m.nights, m.days);
              return (
                <tr key={m.month} className={m.month === currentMonth ? "bg-teal-50/50" : ""}>
                  <td className="px-4 py-2 font-medium">{MONTHS[m.month]}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{m.nights || "–"}</td>
                  <td className="px-2 py-2">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 overflow-hidden rounded-full bg-stone-100 sm:w-36">
                        <div className="h-full rounded-full bg-teal-600" style={{ width: `${p}%` }} />
                      </div>
                      <span className="w-10 text-right tabular-nums text-stone-600">{p} %</span>
                    </div>
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums">
                    {m.revenueCents ? (
                      <span className="inline-flex items-center gap-2">
                        <span className="hidden h-2 rounded-full bg-amber-400 sm:inline-block" style={{ width: `${Math.round((m.revenueCents / maxRevenue) * 60)}px` }} />
                        {euros(m.revenueCents, true)}
                      </span>
                    ) : (
                      "–"
                    )}
                  </td>
                  {hasOwner && <td className="px-2 py-2 text-right tabular-nums text-violet-700">{m.ownerNights || "–"}</td>}
                  <td className="px-4 py-2 text-right tabular-nums text-stone-600">{m.cashCents ? euros(m.cashCents, true) : "–"}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="border-t border-stone-200 font-semibold">
            <tr>
              <td className="px-4 py-2">Total {year}</td>
              <td className="px-2 py-2 text-right tabular-nums">{s.total.nights}</td>
              <td className="px-2 py-2 tabular-nums">{pct(s.total.nights, s.total.days)} %</td>
              <td className="px-2 py-2 text-right tabular-nums">{euros(s.total.revenueCents, true)}</td>
              {hasOwner && <td className="px-2 py-2 text-right tabular-nums text-violet-700">{s.total.ownerNights}</td>}
              <td className="px-4 py-2 text-right tabular-nums">{euros(s.total.cashCents, true)}</td>
            </tr>
          </tfoot>
        </table>
      </section>

      <section className="card space-y-3 text-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">
            <span className="mr-2 inline-block h-3 w-3 rounded bg-violet-500 align-middle" aria-hidden />
            Occupation propriétaire
          </h2>
          <span className="text-stone-600">
            {year} : <strong className="text-lg tabular-nums text-violet-800">{s.total.ownerNights}</strong> nuit{s.total.ownerNights > 1 ? "s" : ""}
            {s.ownerStays.length > 0 && ` · ${s.ownerStays.length} séjour${s.ownerStays.length > 1 ? "s" : ""}`}
          </span>
        </div>
        {s.ownerStays.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {s.ownerStays.map((r) => (
              <li key={r.id}>
                <Link href={`/proprio/reservations/${r.id}`} className="inline-block rounded-md bg-violet-50 px-2 py-1 text-violet-900 hover:bg-violet-100">
                  {formatDayShort(r.checkIn)} → {formatDayShort(r.checkOut)}
                  {!chosen && all.length > 1 && <span className="text-violet-600"> · {all.find((p) => p.id === r.propertyId)?.name}</span>}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-stone-500">Aucune occupation propriétaire en {year}. Activez « Occupation propriétaire » dans une réservation pour la compter ici.</p>
        )}
        {ownerYears.length > 0 && (
          <table className="w-full max-w-md text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="py-1 font-medium">Année</th>
                <th className="py-1 text-right font-medium">Nuits</th>
                {!chosen && all.length > 1 && all.map((p) => <th key={p.id} className="py-1 text-right font-medium">{p.name}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {ownerYears.map((o) => (
                <tr key={o.year} className={o.year === year ? "font-semibold" : ""}>
                  <td className="py-1">
                    <Link href={href({ annee: o.year })} className="hover:underline">{o.year}</Link>
                  </td>
                  <td className="py-1 text-right tabular-nums text-violet-800">{o.nights}</td>
                  {!chosen && all.length > 1 && all.map((p) => <td key={p.id} className="py-1 text-right tabular-nums text-stone-600">{o.byProperty.get(p.id) || "–"}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {!chosen && all.length > 1 && (
        <section className="card space-y-2 text-sm">
          <h2 className="font-semibold">Par logement</h2>
          <ul className="divide-y divide-stone-100">
            {s.byProperty.map(({ id, total }) => (
              <li key={id} className="flex flex-wrap items-center gap-x-4 py-2">
                <Link href={href({ logement: id })} className="font-medium text-teal-700 hover:underline">{all.find((p) => p.id === id)?.name}</Link>
                <span className="text-stone-600">
                  {total.nights} nuits · {pct(total.nights, total.days)} %
                  {total.ownerNights > 0 && <span className="text-violet-700"> · {total.ownerNights} nuits proprio</span>}
                </span>
                <span className="ml-auto tabular-nums">{euros(total.revenueCents, true)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-xs text-stone-500">
        Réservations annulées exclues. Les séjours « Occupation propriétaire » ne comptent ni dans les nuits, ni dans le taux d&apos;occupation, ni dans les revenus. Revenus : montant total de chaque séjour réparti selon ses nuits dans le mois. Encaissé : acomptes et
        soldes à la date du paiement, moins les remboursements (la caution n&apos;est pas comptée).
      </p>
    </div>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="card">
      <div className="text-xs text-stone-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      <div className="mt-0.5 text-xs text-stone-500">{sub}</div>
    </div>
  );
}
