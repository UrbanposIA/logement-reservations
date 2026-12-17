import Link from "next/link";
import { addDays, formatDayShort, formatMonth, parseDay, toDayString, todayUTC } from "@/lib/dates";
import { shownStatus, STATUS_STYLE } from "@/lib/format";
import { MonthArrow, SwipeMonths } from "@/app/proprio/MonthNav";

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

/** Mois affiché (?mois=AAAA-MM) et grille du lundi au dimanche qui le couvre. */
export function monthGrid(mois?: string) {
  const today = todayUTC();
  const monthStart = (mois && parseDay(`${mois}-01`)) || parseDay(toDayString(today).slice(0, 7) + "-01")!;
  const y = monthStart.getUTCFullYear();
  const m = monthStart.getUTCMonth();
  const monthEnd = new Date(Date.UTC(y, m + 1, 1));
  const offset = (monthStart.getUTCDay() + 6) % 7;
  const gridStart = addDays(monthStart, -offset);
  const totalDays = Math.ceil((offset + Math.round((monthEnd.getTime() - monthStart.getTime()) / 86400000)) / 7) * 7;
  const gridEnd = addDays(gridStart, totalDays);
  const days = Array.from({ length: totalDays }, (_, i) => addDays(gridStart, i));
  return {
    today,
    monthStart,
    month: m,
    gridStart,
    gridEnd,
    days,
    key: toDayString(monthStart).slice(0, 7),
    prev: toDayString(new Date(Date.UTC(y, m - 1, 1))).slice(0, 7),
    next: toDayString(monthEnd).slice(0, 7),
  };
}

export type CalendarStay = {
  id: number;
  checkIn: Date;
  checkOut: Date;
  status: string;
  ownerStay?: boolean;
  label: string;
  short: string;
  /** Vue « tous les logements » : pastille de couleur du logement. */
  dot?: string;
};

/** Passage ponctuel affiché dans la case du jour (sociétés externes : pisciniste, plombier…). */
export type CalendarEvent = { key: string; date: Date; label: string; title: string; href?: string };

/**
 * Grille d'un mois avec les séjours. Partagée par le calendrier du propriétaire et celui du ménage.
 * stayHref / addHref à null : pas de lien (lecture seule).
 * capacity : nombre de logements affichés (un jour reste « libre » tant qu'un logement l'est).
 * legend : logements et leur couleur, pour la vue « tous les logements ».
 */
export function CalendarGrid({
  grid,
  stays,
  monthHref,
  todayHref,
  stayHref,
  addHref,
  capacity = 1,
  legend,
  events = [],
}: {
  grid: ReturnType<typeof monthGrid>;
  stays: CalendarStay[];
  monthHref: (mois: string) => string;
  todayHref: string;
  stayHref: ((id: number) => string) | null;
  addHref: ((day: string) => string) | null;
  capacity?: number;
  legend?: { name: string; dot: string }[];
  events?: CalendarEvent[];
}) {
  const { days, today, month, monthStart } = grid;
  const Stay = ({ id, className, title, children }: { id: number; className: string; title: string; children: React.ReactNode }) =>
    stayHref ? (
      <Link href={stayHref(id)} className={`${className} hover:underline`} title={title}>{children}</Link>
    ) : (
      <span className={className} title={title}>{children}</span>
    );

  return (
    <section className="card p-0">
      <div className="flex items-center justify-between gap-2 border-b border-stone-200 px-4 py-3">
        <MonthArrow href={monthHref(grid.prev)} dir="prev" />
        <div className="text-center">
          <h1 className="text-lg font-semibold capitalize">{formatMonth(monthStart)}</h1>
          <Link href={todayHref} className="text-xs text-teal-700 hover:underline">Aujourd&apos;hui</Link>
        </div>
        <MonthArrow href={monthHref(grid.next)} dir="next" />
      </div>

      <div className="grid grid-cols-7 border-b border-stone-200 text-center text-xs font-medium text-stone-500">
        {WEEKDAYS.map((d) => <div key={d} className="py-2">{d}</div>)}
      </div>

      <SwipeMonths prevHref={monthHref(grid.prev)} nextHref={monthHref(grid.next)}>
        <div className="grid grid-cols-7">
          {days.map((day, i) => {
            const ds = toDayString(day);
            const inMonth = day.getUTCMonth() === month;
            const isToday = ds === toDayString(today);
            const staying = stays.filter((r) => r.checkIn <= day && day < r.checkOut);
            const leaving = stays.filter((r) => toDayString(r.checkOut) === ds);
            const free = staying.length < capacity;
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
                  {free && addHref && (
                    <Link
                      href={addHref(ds)}
                      className="text-sm leading-none text-teal-700 opacity-0 transition group-hover:opacity-100 focus:opacity-100 max-sm:opacity-60"
                      title="Nouvelle réservation à cette date"
                    >
                      +
                    </Link>
                  )}
                </div>
                <div className="mt-1 space-y-1">
                  {leaving.map((r) => (
                    <Stay key={`out-${r.id}`} id={r.id} className="block truncate rounded px-1.5 text-[11px] text-stone-500" title={`Départ de ${r.label}`}>
                      ↗ {r.dot && <span className={`mr-0.5 inline-block h-1.5 w-1.5 rounded-full align-middle ${r.dot}`} aria-hidden />}
                      {r.short}
                    </Stay>
                  ))}
                  {staying.map((r) => {
                    const first = toDayString(r.checkIn) === ds || i % 7 === 0;
                    return (
                      <Stay
                        key={r.id}
                        id={r.id}
                        className={`block truncate rounded px-1.5 py-0.5 text-[11px] font-medium ${STATUS_STYLE[shownStatus(r)]}`}
                        title={`${r.label} · ${formatDayShort(r.checkIn)} → ${formatDayShort(r.checkOut)}`}
                      >
                        {r.dot && <span className={`mr-1 inline-block h-2 w-2 rounded-full align-middle ring-1 ring-white ${r.dot}`} aria-hidden />}
                        {first ? r.label : " "}
                      </Stay>
                    );
                  })}
                  {events
                    .filter((e) => toDayString(e.date) === ds)
                    .map((e) =>
                      e.href ? (
                        <Link key={e.key} href={e.href} title={e.title} className="block truncate rounded bg-stone-100 px-1.5 text-[11px] text-stone-700 hover:underline">
                          {e.label}
                        </Link>
                      ) : (
                        <span key={e.key} title={e.title} className="block truncate rounded bg-stone-100 px-1.5 text-[11px] text-stone-700">
                          {e.label}
                        </span>
                      ),
                    )}
                </div>
              </div>
            );
          })}
        </div>
      </SwipeMonths>
      <div className="flex flex-wrap gap-4 px-4 py-3 text-xs text-stone-500">
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-teal-600" /> Confirmée</span>
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-amber-300" /> Option</span>
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-violet-500" /> Propriétaire</span>
        <span>↗ jour de départ</span>
        {events.length > 0 && (
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-stone-200" /> Société externe</span>
        )}
        {legend?.map((l) => (
          <span key={l.name} className="flex items-center gap-1">
            <span className={`h-2.5 w-2.5 rounded-full ${l.dot}`} /> {l.name}
          </span>
        ))}
      </div>
    </section>
  );
}
