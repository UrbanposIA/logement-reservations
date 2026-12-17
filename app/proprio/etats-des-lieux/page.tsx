import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { addDays, formatDayShort, todayUTC } from "@/lib/dates";
import { clientName } from "@/lib/format";
import { exitOpensAt } from "@/lib/guest/exit-rules";
import { isFuture } from "@/lib/guest/format";
import { entryBadge, exitBadge } from "@/lib/edl";
import { countOpenAnomalies } from "@/lib/guest/anomalies";
import { EdlTabs, StatusBadge } from "@/components/edl/ui";
import { resolvePropertyFilter } from "@/lib/properties";
import PropertySwitcher from "@/app/proprio/PropertySwitcher";

export const metadata = { title: "États des lieux" };

// Liste par réservation : statut de l'entrée (client) et de la sortie (ménage, clôturée par le propriétaire).
export default async function InspectionsPage({ searchParams }: PageProps<"/proprio/etats-des-lieux">) {
  await requireOwner();
  const sp = await searchParams;
  const past = sp.vue === "passes";
  const today = todayUTC();
  const { all, current, multi } = await resolvePropertyFilter(sp.logement);
  const lgq = multi && current ? `logement=${current.id}` : "";
  const base = `/proprio/etats-des-lieux${past ? "?vue=passes&" : "?"}`;
  const [list, counts, openAnomalies] = await Promise.all([
    prisma.reservation.findMany({
      where: {
        ...(current ? { propertyId: current.id } : {}),
        status: { not: "annulee" },
        ...(past
          ? { checkOut: { lt: addDays(today, -7) } }
          : { checkOut: { gte: addDays(today, -7) }, checkIn: { lte: addDays(today, 30) } }),
      },
      include: {
        client: true,
        property: true,
        inventorySubmission: { select: { id: true } },
        exitSubmission: { select: { closedAt: true } },
        _count: { select: { inventoryChecks: true, exitChecks: true, anomalies: { where: { status: "ouverte" } } } },
      },
      orderBy: { checkIn: past ? "desc" : "asc" },
      take: 100,
    }),
    prisma.inventoryItem.groupBy({ by: ["propertyId"], where: { active: true }, _count: true }),
    countOpenAnomalies(current?.id),
  ]);
  const itemCount = new Map(counts.map((c) => [c.propertyId, c._count]));
  // Les sorties validées par le ménage à relire passent en premier.
  const toClose = list.filter((r) => r.exitSubmission && !r.exitSubmission.closedAt);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">États des lieux</h1>
        <p className="mt-1 text-sm text-stone-600">
          L&apos;entrée est faite et signée par le client depuis son lien de séjour. La sortie est faite par l&apos;équipe
          ménage, puis vous la relisez et la clôturez.
        </p>
      </div>
      <EdlTabs active={past ? "passes" : "suivi"} openAnomalies={openAnomalies} query={lgq} />
      <PropertySwitcher all={all} currentId={current?.id} href={(id) => `${base}logement=${id}`} allHref={base.slice(0, -1)} />

      {!past && toClose.length > 0 && (
        <p className="rounded-xl bg-violet-50 px-4 py-3 text-sm text-violet-900 ring-1 ring-violet-200">
          {toClose.length === 1 ? "1 sortie attend" : `${toClose.length} sorties attendent`} votre relecture pour être
          clôturée{toClose.length > 1 ? "s" : ""}.
        </p>
      )}

      {list.length === 0 ? (
        <p className="card text-sm text-stone-500">Aucun séjour dans cette période.</p>
      ) : (
        <ul className="space-y-3">
          {list.map((r) => {
            const total = itemCount.get(r.propertyId) ?? 0;
            return (
              <li key={r.id} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 font-medium">
                      {clientName(r.client)}
                      {r._count.anomalies > 0 && (
                        <span className="rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                          {r._count.anomalies} anomalie{r._count.anomalies > 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-stone-500">
                      {multi && !current && <>{r.property.name} · </>}
                      {formatDayShort(r.checkIn)} → {formatDayShort(r.checkOut)}
                    </div>
                  </div>
                  <Link href={`/proprio/etats-des-lieux/${r.id}`} className="btn-secondary px-3 py-1.5">
                    {r.exitSubmission && !r.exitSubmission.closedAt ? "Relire et clôturer" : "Comparer"}
                  </Link>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-stone-50 px-3 py-2 text-sm">
                    <span className="text-stone-600">Entrée</span>
                    <StatusBadge b={entryBadge(r, Boolean(r.inventorySubmission), r._count.inventoryChecks, total)} />
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-stone-50 px-3 py-2 text-sm">
                    <span className="text-stone-600">Sortie</span>
                    <span className="flex items-center gap-2">
                      <StatusBadge b={exitBadge(r, r.exitSubmission, r._count.exitChecks, total)} />
                      {!r.exitSubmission && !isFuture(exitOpensAt(r)) && (
                        <Link href={`/menage/sorties/${r.id}`} className="text-xs font-medium text-teal-700 hover:underline">
                          Faire →
                        </Link>
                      )}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
