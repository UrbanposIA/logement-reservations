import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { formatDayShort, nights, todayUTC } from "@/lib/dates";
import { euros, moneySummary } from "@/lib/money";
import { clientName, guests, STATUS_BADGE, STATUS_LABEL } from "@/lib/format";

export const metadata = { title: "Réservations" };

export default async function ReservationsPage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  await requireOwner();
  const past = (await searchParams).vue === "passees";
  const today = todayUTC();
  const list = await prisma.reservation.findMany({
    where: past ? { checkOut: { lt: today } } : { checkOut: { gte: today } },
    include: { client: true, property: true, payments: { select: { kind: true, amountCents: true } } },
    orderBy: { checkIn: past ? "desc" : "asc" },
    take: 200,
  });
  const multi = (await prisma.property.count()) > 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Réservations</h1>
        <Link href="/proprio/reservations/nouvelle" className="btn-primary">+ Nouvelle réservation</Link>
      </div>
      <div className="flex gap-2 text-sm">
        <Link href="/proprio/reservations" className={`rounded-md px-3 py-1.5 ${!past ? "bg-stone-800 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200"}`}>À venir et en cours</Link>
        <Link href="/proprio/reservations?vue=passees" className={`rounded-md px-3 py-1.5 ${past ? "bg-stone-800 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200"}`}>Passées</Link>
      </div>
      <div className="card overflow-x-auto p-0">
        {list.length === 0 ? (
          <p className="p-5 text-sm text-stone-500">Aucune réservation.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 text-xs text-stone-500">
              <tr><th className="px-4 py-2 font-medium">Client</th><th className="px-4 py-2 font-medium">Dates</th><th className="px-4 py-2 font-medium">Personnes</th><th className="px-4 py-2 font-medium">Paiement</th><th className="px-4 py-2 font-medium">Statut</th></tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id} className="border-b border-stone-100 last:border-0 hover:bg-stone-50">
                  <td className="px-4 py-2.5"><Link href={`/proprio/reservations/${r.id}`} className="font-medium text-teal-800 hover:underline">{clientName(r.client)}</Link>{multi && <div className="text-xs text-stone-500">{r.property.name}</div>}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{formatDayShort(r.checkIn)} → {formatDayShort(r.checkOut)} <span className="text-stone-400">({nights(r.checkIn, r.checkOut)} n.)</span></td>
                  <td className="px-4 py-2.5 text-stone-600">{guests(r)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5"><PayBadge r={r} /></td>
                  <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 text-xs ring-1 ${STATUS_BADGE[r.status]}`}>{STATUS_LABEL[r.status]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function PayBadge({ r }: { r: Parameters<typeof moneySummary>[0] & { status: string; payments: { kind: string; amountCents: number }[]; property: { depositAmount: string } } }) {
  if (r.status === "annulee") return null;
  const m = moneySummary(r, r.payments, r.property.depositAmount);
  if (m.due == null) return <span className="text-xs text-stone-400">montant à indiquer</span>;
  const deposit = m.depositState === "recue" ? <span className="ml-1 text-xs text-amber-700">· caution en dépôt</span> : null;
  if (m.due <= 0) return <span className="text-xs text-emerald-700">Payé{deposit}</span>;
  return <span className="text-xs text-rose-700">Reste {euros(m.due, true)}{deposit}</span>;
}
