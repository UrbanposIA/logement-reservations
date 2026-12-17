import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { formatDayShort } from "@/lib/dates";
import { clientName } from "@/lib/format";
import { resolveProperty } from "@/lib/properties";
import { countOpenAnomalies } from "@/lib/guest/anomalies";
import PropertySwitcher from "@/app/proprio/PropertySwitcher";
import { CheckPill, EdlTabs } from "@/components/edl/ui";

export const metadata = { title: "Historique des états des lieux" };

type Hit = { reservationId: number; date: Date; phase: "entree" | "sortie"; status: string; comment: string | null };

// Historique par logement : quels objets reviennent souvent manquants ou abîmés, séjour après séjour.
export default async function HistoryPage({ searchParams }: PageProps<"/proprio/etats-des-lieux/historique">) {
  await requireOwner();
  const { all, current } = await resolveProperty((await searchParams).logement as string | undefined);
  const openCount = await countOpenAnomalies(current?.id);
  const header = (
    <>
      <div>
        <h1 className="text-2xl font-semibold">États des lieux</h1>
        <p className="mt-1 text-sm text-stone-600">
          Suivi de l&apos;usure dans le temps : les objets signalés manquants ou abîmés, séjour après séjour.
        </p>
      </div>
      <EdlTabs active="historique" openAnomalies={openCount} query={all.length > 1 && current ? `logement=${current.id}` : ""} />
      <PropertySwitcher all={all} currentId={current?.id} href={(id) => `/proprio/etats-des-lieux/historique?logement=${id}`} />
    </>
  );
  if (!current) return <div className="space-y-5">{header}<p className="card text-sm text-stone-500">Aucun logement.</p></div>;

  const stays = await prisma.reservation.findMany({
    where: {
      propertyId: current.id,
      status: { not: "annulee" },
      OR: [{ inventorySubmission: { isNot: null } }, { exitSubmission: { isNot: null } }],
    },
    include: {
      client: true,
      inventorySubmission: { select: { submittedAt: true } },
      exitSubmission: { select: { submittedAt: true, closedAt: true } },
      inventoryChecks: { where: { status: { not: "ok" } }, include: { item: true } },
      exitChecks: { where: { status: { not: "ok" } }, include: { item: true } },
      anomalies: { where: { kind: "autre" }, select: { id: true, title: true, phase: true, status: true } },
    },
    orderBy: { checkOut: "desc" },
  });

  // Par objet : chaque fois qu'il a été signalé (une fois par séjour et par phase).
  const byItem = new Map<number, { name: string; category: string; active: boolean; hits: Hit[] }>();
  for (const r of stays) {
    const add = (phase: "entree" | "sortie", c: (typeof r.inventoryChecks)[number]) => {
      const e = byItem.get(c.itemId) ?? { name: c.item.name, category: c.item.category, active: c.item.active, hits: [] };
      e.hits.push({ reservationId: r.id, date: phase === "entree" ? r.checkIn : r.checkOut, phase, status: c.status, comment: c.comment });
      byItem.set(c.itemId, e);
    };
    r.inventoryChecks.forEach((c) => add("entree", c));
    r.exitChecks.forEach((c) => add("sortie", c));
  }
  const items = [...byItem.entries()]
    .map(([id, e]) => ({ id, ...e, hits: e.hits.sort((a, b) => b.date.getTime() - a.date.getTime()) }))
    .sort((a, b) => b.hits.length - a.hits.length || b.hits[0].date.getTime() - a.hits[0].date.getTime());
  const closedExits = stays.filter((r) => r.exitSubmission).length;
  const totalIssues = stays.reduce((n, r) => n + r.exitChecks.length + r.anomalies.filter((a) => a.phase === "sortie").length, 0);

  return (
    <div className="space-y-5">
      {header}

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Séjours avec état des lieux" value={stays.length} />
        <Stat label="Sorties faites" value={closedExits} />
        <Stat label="Problèmes au départ" value={totalIssues} hint={closedExits ? `${(totalIssues / closedExits).toFixed(1)} par séjour` : undefined} />
      </div>

      <section className="card p-0">
        <h2 className="border-b border-stone-100 px-4 py-3 font-semibold">Objets signalés</h2>
        {items.length === 0 ? (
          <p className="p-4 text-sm text-stone-500">Aucun objet signalé pour l&apos;instant.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {items.map((it) => {
              const exitHits = it.hits.filter((h) => h.phase === "sortie").length;
              return (
                <li key={it.id} className="px-4 py-3">
                  <details>
                    <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
                      <span>
                        <span className="font-medium">{it.name}</span>
                        <span className="text-sm text-stone-500"> · {it.category}</span>
                        {!it.active && <span className="text-xs text-stone-400"> (retiré de l&apos;inventaire)</span>}
                      </span>
                      <span className="flex items-center gap-2 text-sm">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${it.hits.length >= 3 ? "bg-rose-600 text-white" : it.hits.length === 2 ? "bg-amber-500 text-white" : "bg-stone-100 text-stone-700"}`}>
                          {it.hits.length} fois
                        </span>
                        <span className="text-stone-500">
                          {exitHits} au départ · dernier le {formatDayShort(it.hits[0].date)}
                        </span>
                      </span>
                    </summary>
                    <ul className="mt-2 space-y-1 border-l-2 border-stone-200 pl-3 text-sm">
                      {it.hits.map((h, i) => (
                        <li key={i} className="flex flex-wrap items-center gap-2">
                          <span className="w-20 text-stone-500">{formatDayShort(h.date)}</span>
                          <CheckPill status={h.status} />
                          <span className="text-stone-500">{h.phase === "entree" ? "à l'arrivée" : "au départ"}</span>
                          {h.comment && <span className="text-stone-700">« {h.comment} »</span>}
                          <Link href={`/proprio/etats-des-lieux/${h.reservationId}`} className="text-teal-700 hover:underline">
                            voir →
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card p-0">
        <h2 className="border-b border-stone-100 px-4 py-3 font-semibold">Séjours</h2>
        {stays.length === 0 ? (
          <p className="p-4 text-sm text-stone-500">Aucun état des lieux validé pour ce logement.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {stays.map((r) => {
              const out = [...r.exitChecks.map((c) => c.item.name), ...r.anomalies.filter((a) => a.phase === "sortie").map((a) => a.title)];
              return (
                <li key={r.id}>
                  <Link href={`/proprio/etats-des-lieux/${r.id}`} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 hover:bg-stone-50">
                    <span>
                      <span className="font-medium">
                        {formatDayShort(r.checkIn)} → {formatDayShort(r.checkOut)}
                      </span>
                      <span className="text-sm text-stone-500"> · {clientName(r.client)}</span>
                      {out.length > 0 && <span className="block text-sm text-rose-700">Au départ : {out.join(", ")}</span>}
                      {r.inventoryChecks.length > 0 && (
                        <span className="block text-sm text-amber-700">
                          À l&apos;arrivée : {r.inventoryChecks.map((c) => c.item.name).join(", ")}
                        </span>
                      )}
                    </span>
                    <span className="text-sm">
                      {out.length === 0 && r.exitSubmission ? (
                        <span className="text-emerald-700">Rien à signaler</span>
                      ) : !r.exitSubmission ? (
                        <span className="text-stone-500">Sortie non faite</span>
                      ) : (
                        <span className="text-rose-700">{out.length} problème{out.length > 1 ? "s" : ""}</span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="card p-3">
      <div className="text-2xl font-semibold">{value}</div>
      <div className="text-xs text-stone-500">{label}</div>
      {hint && <div className="text-xs text-stone-400">{hint}</div>}
    </div>
  );
}
