import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { formatDayShort, nights, toDayString } from "@/lib/dates";
import { clientName, guests } from "@/lib/format";
import { CalendarGrid, monthGrid } from "@/components/CalendarGrid";
import { resolveProperty } from "@/lib/properties";
import PropertySwitcher from "./PropertySwitcher";

export const metadata = { title: "Calendrier" };

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ mois?: string; logement?: string }> }) {
  await requireOwner();
  const { mois, logement } = await searchParams;
  const { all, current } = await resolveProperty(logement);
  if (!current) {
    return (
      <div className="card mx-auto max-w-md text-center">
        <p className="mb-4 text-stone-600">Ajoutez d&apos;abord votre logement.</p>
        <Link href="/proprio/logements" className="btn-primary">Ajouter un logement</Link>
      </div>
    );
  }
  const lg = all.length > 1 ? `&logement=${current.id}` : "";
  const grid = monthGrid(mois);
  const { today, monthStart, gridStart, gridEnd } = grid;

  const [reservations, upcoming] = await Promise.all([
    prisma.reservation.findMany({
      where: { propertyId: current.id, status: { not: "annulee" }, checkIn: { lt: gridEnd }, checkOut: { gt: gridStart } },
      include: { client: true },
      orderBy: { checkIn: "asc" },
    }),
    prisma.reservation.findMany({
      where: { propertyId: current.id, status: { not: "annulee" }, checkOut: { gte: today } },
      include: { client: true },
      orderBy: { checkIn: "asc" },
      take: 6,
    }),
  ]);

  return (
    <div className="space-y-4">
    <PropertySwitcher all={all} currentId={current.id} href={(id) => `/proprio?mois=${toDayString(monthStart).slice(0, 7)}&logement=${id}`} />
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <CalendarGrid
        grid={grid}
        stays={reservations.map((r) => ({ ...r, label: clientName(r.client), short: r.client.lastName }))}
        monthHref={(mo) => `/proprio?mois=${mo}${lg}`}
        todayHref="/proprio"
        stayHref={(id) => `/proprio/reservations/${id}`}
        addHref={(ds) => `/proprio/reservations/nouvelle?arrivee=${ds}${lg}`}
      />

      <aside className="space-y-4">
        <Link href={`/proprio/reservations/nouvelle?logement=${current.id}`} className="btn-primary w-full">+ Nouvelle réservation</Link>
        <div className="card">
          <h2 className="mb-3 text-sm font-semibold text-stone-700">Séjours à venir</h2>
          {upcoming.length === 0 && <p className="text-sm text-stone-500">Aucune réservation à venir.</p>}
          <ul className="space-y-3">
            {upcoming.map((r) => {
              const now = r.checkIn <= today && today < r.checkOut;
              return (
                <li key={r.id}>
                  <Link href={`/proprio/reservations/${r.id}`} className="block rounded-lg p-2 -m-2 hover:bg-stone-50">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">{clientName(r.client)}</span>
                      {now && <span className="rounded-full bg-teal-50 px-2 text-[11px] text-teal-800">en cours</span>}
                      {r.status === "option" && <span className="rounded-full bg-amber-50 px-2 text-[11px] text-amber-800">option</span>}
                    </div>
                    <div className="text-xs text-stone-500">
                      {formatDayShort(r.checkIn)} → {formatDayShort(r.checkOut)} · {nights(r.checkIn, r.checkOut)} nuits · {guests(r)}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </aside>
    </div>
    </div>
  );
}
