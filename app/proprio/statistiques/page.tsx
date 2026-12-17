import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { listProperties } from "@/lib/properties";
import { todayUTC } from "@/lib/dates";
import { euros } from "@/lib/money";
import { nightsByYear, yearStats } from "@/lib/stats";
import { formatDayShort } from "@/lib/dates";

export const metadata = { title: "Statistiques" };

const MONTHS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const pct = (nights: number, days: number) => (days ? Math.round((nights / days) * 100) : 0);
// Taux d'occupation : nuits louées sur les nuits disponibles à la location (nuits propriétaire retirées).
const rate = (x: { nights: number; days: number; ownerNights: number }) => pct(x.nights, x.days - x.ownerNights);
const free = (x: { days: number; ownerNights: number }) => x.days - x.ownerNights;

export default async function StatsPage({ searchParams }: PageProps<"/proprio/statistiques">) {
  await requireOwner();
  const sp = await searchParams;
  const thisYear = todayUTC().getUTCFullYear();
  const y = Number(sp.annee);
  const year = Number.isInteger(y) && y > 2000 && y < 2100 ? y : thisYear;
  const all = await listProperties();
  const chosen = all.find((p) => String(p.id) === sp.logement);
  const ids = chosen ? [chosen.id] : all.map((p) => p.id);
  const [s, years] = await Promise.all([yearStats(year, ids), nightsByYear(ids)]);
  const multi = !chosen && all.length > 1;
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
        <Kpi
          label="Taux d'occupation"
          value={`${rate(s.total)} %`}
          sub={`${s.total.nights} nuit${s.total.nights > 1 ? "s" : ""} louée${s.total.nights > 1 ? "s" : ""} sur ${free(s.total)} disponibles${hasOwner ? ` (${s.total.ownerNights} proprio retirées)` : ""}`}
        />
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
              const p = rate(m);
              const rentedW = pct(m.nights, m.days);
              const ownerW = pct(m.ownerNights, m.days);
              return (
                <tr key={m.month} className={m.month === currentMonth ? "bg-teal-50/50" : ""}>
                  <td className="px-4 py-2 font-medium">{MONTHS[m.month]}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{m.nights || "–"}</td>
                  <td className="px-2 py-2">
                    <div className="flex items-center gap-2">
                      <div
                        className="flex h-2 w-24 overflow-hidden rounded-full bg-stone-100 sm:w-36"
                        title={`${m.nights} nuits louées, ${m.ownerNights} nuits propriétaire, ${m.days - m.nights - m.ownerNights} libres`}
                      >
                        <div className="h-full bg-teal-600" style={{ width: `${rentedW}%` }} />
                        <div className="h-full bg-violet-500" style={{ width: `${ownerW}%` }} />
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
              <td className="px-2 py-2 tabular-nums">{rate(s.total)} %</td>
              <td className="px-2 py-2 text-right tabular-nums">{euros(s.total.revenueCents, true)}</td>
              {hasOwner && <td className="px-2 py-2 text-right tabular-nums text-violet-700">{s.total.ownerNights}</td>}
              <td className="px-4 py-2 text-right tabular-nums">{euros(s.total.cashCents, true)}</td>
            </tr>
          </tfoot>
        </table>
      </section>

      <section className="card space-y-4 text-sm">
        <h2 className="font-semibold">Nuits louées et nuits propriétaire</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <MiniStat color="bg-teal-600" label={`Louées en ${year}`} value={s.total.nights} total={s.total.days} />
          <MiniStat color="bg-violet-500" label={`Propriétaire en ${year}`} value={s.total.ownerNights} total={s.total.days} />
          <MiniStat color="bg-stone-200" label={`Libres en ${year}`} value={s.total.days - s.total.nights - s.total.ownerNights} total={s.total.days} />
        </div>
        <Split rented={s.total.nights} owner={s.total.ownerNights} />

        {s.ownerStays.length > 0 ? (
          <div>
            <div className="mb-1 text-xs text-stone-500">Séjours propriétaire en {year}</div>
            <ul className="flex flex-wrap gap-2">
              {s.ownerStays.map((r) => (
                <li key={r.id}>
                  <Link href={`/proprio/reservations/${r.id}`} className="inline-block rounded-md bg-violet-50 px-2 py-1 text-violet-900 hover:bg-violet-100">
                    {formatDayShort(r.checkIn)} → {formatDayShort(r.checkOut)}
                    {multi && <span className="text-violet-600"> · {all.find((p) => p.id === r.propertyId)?.name}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-stone-500">Aucune occupation propriétaire en {year}. Activez « Occupation propriétaire » dans une réservation pour la compter ici.</p>
        )}

        {years.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="py-1 font-medium">Année</th>
                  <th className="py-1 text-right font-medium text-teal-700">Louées</th>
                  <th className="py-1 text-right font-medium text-violet-700">Proprio</th>
                  <th className="py-1 pl-4 font-medium">Répartition</th>
                  {multi && all.map((p) => <th key={p.id} className="py-1 text-right font-medium">{p.name}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {years.map((y) => (
                  <tr key={y.year} className={y.year === year ? "font-semibold" : ""}>
                    <td className="py-1.5">
                      <Link href={href({ annee: y.year })} className="hover:underline">{y.year}</Link>
                    </td>
                    <td className="py-1.5 text-right tabular-nums text-teal-800">{y.rented}</td>
                    <td className="py-1.5 text-right tabular-nums text-violet-800">{y.owner}</td>
                    <td className="py-1.5 pl-4 font-normal"><Split rented={y.rented} owner={y.owner} compact /></td>
                    {multi &&
                      all.map((p) => {
                        const n = y.byProperty.get(p.id);
                        return (
                          <td key={p.id} className="py-1.5 text-right tabular-nums font-normal text-stone-600">
                            {n ? <><span className="text-teal-800">{n.rented}</span> / <span className="text-violet-800">{n.owner}</span></> : "–"}
                          </td>
                        );
                      })}
                  </tr>
                ))}
              </tbody>
            </table>
            {multi && <p className="mt-1 text-xs text-stone-500">Par logement : nuits louées / nuits propriétaire.</p>}
          </div>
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
                  {total.nights} nuits louées · {rate(total)} %
                  {total.ownerNights > 0 && <span className="text-violet-700"> · {total.ownerNights} nuits proprio</span>}
                </span>
                <span className="ml-auto tabular-nums">{euros(total.revenueCents, true)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-xs text-stone-500">
        Réservations annulées exclues. Les séjours « Occupation propriétaire » ne comptent ni dans les nuits louées ni dans les revenus ; le taux d&apos;occupation se calcule sur les nuits disponibles (nuits propriétaire retirées). Revenus : montant total de chaque séjour réparti selon ses nuits dans le mois. Encaissé : acomptes et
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

function MiniStat({ color, label, value, total }: { color: string; label: string; value: number; total: number }) {
  return (
    <div className="rounded-lg bg-stone-50 px-3 py-2">
      <div className="flex items-center gap-1.5 text-xs text-stone-500">
        <span className={`h-2.5 w-2.5 rounded ${color}`} aria-hidden /> {label}
      </div>
      <div className="mt-0.5 text-xl font-semibold tabular-nums">
        {value} <span className="text-sm font-normal text-stone-500">nuit{value > 1 ? "s" : ""} · {pct(value, total)} %</span>
      </div>
    </div>
  );
}

/** Barre louées / propriétaire (part de chacune parmi les nuits occupées). */
function Split({ rented, owner, compact = false }: { rented: number; owner: number; compact?: boolean }) {
  const occupied = rented + owner;
  if (!occupied) return <span className="text-stone-400">–</span>;
  const r = pct(rented, occupied);
  return (
    <div className={compact ? "flex items-center gap-2" : "space-y-1"}>
      <div className={`flex overflow-hidden rounded-full bg-stone-100 ${compact ? "h-2 w-32" : "h-3 w-full"}`}>
        <div className="h-full bg-teal-600" style={{ width: `${r}%` }} />
        <div className="h-full bg-violet-500" style={{ width: `${100 - r}%` }} />
      </div>
      <span className="text-xs text-stone-600">
        {r} % louées · {100 - r} % propriétaire{compact ? "" : ` (sur ${occupied} nuits occupées)`}
      </span>
    </div>
  );
}
