import { tradeOf } from "@/lib/trades";
import { prisma } from "@/lib/db";
import { guests } from "@/lib/format";
import { propertyDot, resolvePropertyFilter } from "@/lib/properties";
import { permissionsFor, requirePermission } from "@/lib/settings";
import { CalendarGrid, monthGrid } from "@/components/CalendarGrid";
import PropertySwitcher from "@/app/proprio/PropertySwitcher";

export const metadata = { title: "Calendrier" };

// Calendrier en lecture seule pour l'équipe ménage : nom de famille et nombre de personnes.
// Plusieurs logements : tous par défaut (une couleur par logement), ou un seul.
export default async function CleanerCalendarPage({ searchParams }: PageProps<"/menage/calendrier">) {
  const user = await requirePermission("calendrier");
  const { mois, logement } = await searchParams;
  const { all, current, multi } = await resolvePropertyFilter(logement);
  if (all.length === 0) return <p className="text-stone-500">Aucun logement.</p>;
  const grid = monthGrid(typeof mois === "string" ? mois : undefined);
  const lg = multi && current ? `&logement=${current.id}` : "";
  const showAll = multi && !current;
  const names = new Map(all.map((p) => [p.id, p.name]));
  const canExit = (await permissionsFor(user)).includes("sorties");

  const visits = await prisma.externalVisit.findMany({
    where: { ...(current ? { propertyId: current.id } : {}), date: { gte: grid.gridStart, lt: grid.gridEnd } },
    orderBy: [{ date: "asc" }, { time: "asc" }],
  });
  const reservations = await prisma.reservation.findMany({
    where: {
      ...(current ? { propertyId: current.id } : {}),
      status: { not: "annulee" },
      checkIn: { lt: grid.gridEnd },
      checkOut: { gt: grid.gridStart },
    },
    include: { client: { select: { lastName: true } } },
    orderBy: { checkIn: "asc" },
  });

  return (
    <div className="space-y-4">
      <PropertySwitcher
        all={all}
        currentId={current?.id}
        href={(id) => `/menage/calendrier?mois=${grid.key}&logement=${id}`}
        allHref={`/menage/calendrier?mois=${grid.key}`}
        dots={showAll ? (id) => propertyDot(all, id) : undefined}
      />
      <CalendarGrid
        grid={grid}
        stays={reservations.map((r) => ({
          ...r,
          label: `${r.client.lastName} · ${guests(r)}${showAll ? ` · ${names.get(r.propertyId)}` : ""}`,
          short: r.client.lastName,
          dot: showAll ? propertyDot(all, r.propertyId) : undefined,
        }))}
        events={visits.map((v) => ({
          key: `v-${v.id}`,
          date: v.date,
          label: `${tradeOf(v.trade).emoji} ${v.company}`,
          title: `${v.company} · ${tradeOf(v.trade).label}${v.time ? ` · ${v.time}` : ""}${showAll ? ` · ${names.get(v.propertyId)}` : ""}`,
        }))}
        monthHref={(mo) => `/menage/calendrier?mois=${mo}${lg}`}
        todayHref="/menage/calendrier"
        stayHref={canExit ? (id) => `/menage/sorties/${id}` : null}
        addHref={null}
        legend={showAll ? all.map((p) => ({ name: p.name, dot: propertyDot(all, p.id) })) : undefined}
      />
    </div>
  );
}
