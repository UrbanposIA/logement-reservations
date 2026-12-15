import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { addDays, formatDayShort, formatMonth, nights, parseDay, toDayString, todayUTC } from "@/lib/dates";
import { clientName, guests, STATUS_STYLE } from "@/lib/format";
import { resolveProperty } from "@/lib/properties";
import PropertySwitcher from "./PropertySwitcher";
import { MonthArrow, SwipeMonths } from "./MonthNav";

export const metadata = { title: "Calendrier" };

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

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
  const today = todayUTC();
  const monthStart = (mois && parseDay(`${mois}-01`)) || parseDay(toDayString(today).slice(0, 7) + "-01")!;
  const y = monthStart.getUTCFullYear();
  const m = monthStart.getUTCMonth();
  const monthEnd = new Date(Date.UTC(y, m + 1, 1));
  const prev = toDayString(new Date(Date.UTC(y, m - 1, 1))).slice(0, 7);
  const next = toDayString(monthEnd).slice(0, 7);

  // Grille du lundi au dimanche
  const offset = (monthStart.getUTCDay() + 6) % 7;
  const gridStart = addDays(monthStart, -offset);
  const totalDays = Math.ceil((offset + Math.round((monthEnd.getTime() - monthStart.getTime()) / 86400000)) / 7) * 7;
  const gridEnd = addDays(gridStart, totalDays);
  const days = Array.from({ length: totalDays }, (_, i) => addDays(gridStart, i));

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
      <section className="card p-0">
        <div className="flex items-center justify-between gap-2 border-b border-stone-200 px-4 py-3">
          <MonthArrow href={`/proprio?mois=${prev}${lg}`} dir="prev" />
          <div className="text-center">
            <h1 className="text-lg font-semibold capitalize">{formatMonth(monthStart)}</h1>
            <Link href="/proprio" className="text-xs text-teal-700 hover:underline">Aujourd&apos;hui</Link>
          </div>
          <MonthArrow href={`/proprio?mois=${next}${lg}`} dir="next" />
        </div>

        <div className="grid grid-cols-7 border-b border-stone-200 text-center text-xs font-medium text-stone-500">
          {WEEKDAYS.map((d) => <div key={d} className="py-2">{d}</div>)}
        </div>

        <SwipeMonths prevHref={`/proprio?mois=${prev}${lg}`} nextHref={`/proprio?mois=${next}${lg}`}>
        <div className="grid grid-cols-7">
          {days.map((day, i) => {
            const ds = toDayString(day);
            const inMonth = day.getUTCMonth() === m;
            const isToday = ds === toDayString(today);
            const staying = reservations.filter((r) => r.checkIn <= day && day < r.checkOut);
            const leaving = reservations.filter((r) => toDayString(r.checkOut) === ds);
            const free = staying.length === 0;
            return (
              <div
                key={ds}
                className={`group relative min-h-24 border-b border-r border-stone-100 p-1 ${i % 7 === 6 ? "border-r-0" : ""} ${inMonth ? "bg-white" : "bg-stone-50"}`}
              >
                <div className="flex items-center justify-between px-1">
                  <span
                    className={`text-xs ${isToday ? "flex h-5 w-5 items-center justify-center rounded-full bg-teal-700 font-semibold text-white" : inMonth ? "text-stone-700" : "text-stone-400"}`}
                  >
                    {day.getUTCDate()}
                  </span>
                  {free && (
                    <Link
                      href={`/proprio/reservations/nouvelle?arrivee=${ds}${lg}`}
                      className="text-sm leading-none text-teal-700 opacity-0 transition group-hover:opacity-100 focus:opacity-100 max-sm:opacity-60"
                      title="Nouvelle réservation à cette date"
                    >
                      +
                    </Link>
                  )}
                </div>
                <div className="mt-1 space-y-1">
                  {leaving.map((r) => (
                    <Link
                      key={`out-${r.id}`}
                      href={`/proprio/reservations/${r.id}`}
                      className="block truncate rounded px-1.5 text-[11px] text-stone-500 hover:underline"
                      title={`Départ de ${clientName(r.client)}`}
                    >
                      ↗ {r.client.lastName}
                    </Link>
                  ))}
                  {staying.map((r) => {
                    const first = toDayString(r.checkIn) === ds || i % 7 === 0;
                    return (
                      <Link
                        key={r.id}
                        href={`/proprio/reservations/${r.id}`}
                        className={`block truncate rounded px-1.5 py-0.5 text-[11px] font-medium ${STATUS_STYLE[r.status]}`}
                        title={`${clientName(r.client)} · ${formatDayShort(r.checkIn)} → ${formatDayShort(r.checkOut)}`}
                      >
                        {first ? clientName(r.client) : " "}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        </SwipeMonths>
        <div className="flex flex-wrap gap-4 px-4 py-3 text-xs text-stone-500">
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-teal-600" /> Confirmée</span>
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-amber-300" /> Option</span>
          <span>↗ jour de départ</span>
        </div>
      </section>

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
