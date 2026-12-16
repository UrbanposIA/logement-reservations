import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { addDays, formatDayShort, todayUTC } from "@/lib/dates";
import { clientName } from "@/lib/format";
import { accessState } from "@/lib/access";
import { exitOpensAt } from "@/lib/guest/exit-rules";
import { isFuture } from "@/lib/guest/format";

export const metadata = { title: "États des lieux" };

type Badge = { label: string; tone: "ok" | "wip" | "todo" | "off" };
const TONE: Record<Badge["tone"], string> = {
  ok: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  wip: "bg-amber-50 text-amber-800 ring-amber-200",
  todo: "bg-sky-50 text-sky-800 ring-sky-200",
  off: "bg-stone-100 text-stone-500 ring-stone-200",
};

// Vue d'ensemble : entrée faite par le client, sortie faite par le ménage (ou le propriétaire).
export default async function InspectionsPage({ searchParams }: PageProps<"/proprio/etats-des-lieux">) {
  await requireOwner();
  const past = (await searchParams).vue === "passes";
  const today = todayUTC();
  const list = await prisma.reservation.findMany({
    where: {
      status: { not: "annulee" },
      ...(past
        ? { checkOut: { lt: addDays(today, -7) } }
        : { checkOut: { gte: addDays(today, -7) }, checkIn: { lte: addDays(today, 30) } }),
    },
    include: {
      client: true,
      property: true,
      inventorySubmission: { select: { id: true } },
      exitSubmission: { select: { id: true } },
      _count: { select: { inventoryChecks: true, exitChecks: true } },
    },
    orderBy: { checkIn: past ? "desc" : "asc" },
    take: 100,
  });
  const counts = await prisma.inventoryItem.groupBy({ by: ["propertyId"], where: { active: true }, _count: true });
  const itemCount = new Map(counts.map((c) => [c.propertyId, c._count]));
  const multi = (await prisma.property.count()) > 1;

  const entry = (r: (typeof list)[number]): Badge => {
    if (r.inventorySubmission) return { label: "Validé", tone: "ok" };
    if (r._count.inventoryChecks) return { label: `En cours ${r._count.inventoryChecks}/${itemCount.get(r.propertyId) ?? 0}`, tone: "wip" };
    const s = accessState(r);
    if (s === "pas_encore") return { label: "Pas encore ouvert", tone: "off" };
    if (s === "expire") return { label: "Non fait", tone: "off" };
    return { label: "À faire par le client", tone: "todo" };
  };
  const exit = (r: (typeof list)[number]): Badge => {
    if (r.exitSubmission) return { label: "Validé", tone: "ok" };
    if (r._count.exitChecks) return { label: `En cours ${r._count.exitChecks}/${itemCount.get(r.propertyId) ?? 0}`, tone: "wip" };
    if (isFuture(exitOpensAt(r))) return { label: "Après le départ", tone: "off" };
    return { label: "À faire", tone: "todo" };
  };
  const B = ({ b }: { b: Badge }) => <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${TONE[b.tone]}`}>{b.label}</span>;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">États des lieux</h1>
        <p className="mt-1 text-sm text-stone-600">
          L&apos;entrée est faite par le client depuis son lien de séjour. La sortie est faite par l&apos;équipe ménage, ou par vous.
        </p>
      </div>
      <div className="flex gap-2 text-sm">
        <Link href="/proprio/etats-des-lieux" className={`rounded-full px-3 py-1.5 ${!past ? "bg-stone-800 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200"}`}>En cours et à venir</Link>
        <Link href="/proprio/etats-des-lieux?vue=passes" className={`rounded-full px-3 py-1.5 ${past ? "bg-stone-800 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200"}`}>Plus anciens</Link>
      </div>

      {list.length === 0 ? (
        <p className="card text-sm text-stone-500">Aucun séjour dans cette période.</p>
      ) : (
        <ul className="space-y-3">
          {list.map((r) => (
            <li key={r.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="font-medium">{clientName(r.client)}</div>
                  <div className="text-sm text-stone-500">
                    {multi && <>{r.property.name} · </>}
                    {formatDayShort(r.checkIn)} → {formatDayShort(r.checkOut)}
                  </div>
                </div>
                <Link href={`/proprio/etats-des-lieux/${r.id}`} className="btn-secondary px-3 py-1.5">Voir le détail</Link>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <div className="flex items-center justify-between gap-2 rounded-lg bg-stone-50 px-3 py-2 text-sm">
                  <span className="text-stone-600">Entrée <span className="text-stone-400">(client)</span></span>
                  <B b={entry(r)} />
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-stone-50 px-3 py-2 text-sm">
                  <span className="text-stone-600">Sortie <span className="text-stone-400">(ménage)</span></span>
                  <span className="flex items-center gap-2">
                    <B b={exit(r)} />
                    {!r.exitSubmission && !isFuture(exitOpensAt(r)) && (
                      <Link href={`/menage/sorties/${r.id}`} className="text-xs font-medium text-teal-700 hover:underline">Faire →</Link>
                    )}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
