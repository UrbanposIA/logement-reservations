import { prisma } from "@/lib/db";
import { guests } from "@/lib/format";
import { resolveProperty } from "@/lib/properties";
import { permissionsFor, requirePermission } from "@/lib/settings";
import { CalendarGrid, monthGrid } from "@/components/CalendarGrid";
import PropertySwitcher from "@/app/proprio/PropertySwitcher";

export const metadata = { title: "Calendrier" };

// Calendrier en lecture seule pour l'équipe ménage : nom de famille et nombre de personnes.
export default async function CleanerCalendarPage({ searchParams }: PageProps<"/menage/calendrier">) {
  const user = await requirePermission("calendrier");
  const { mois, logement } = await searchParams;
  const { all, current } = await resolveProperty(typeof logement === "string" ? logement : null);
  if (!current) return <p className="text-stone-500">Aucun logement.</p>;
  const grid = monthGrid(typeof mois === "string" ? mois : undefined);
  const lg = all.length > 1 ? `&logement=${current.id}` : "";
  const canExit = (await permissionsFor(user)).includes("sorties");

  const reservations = await prisma.reservation.findMany({
    where: { propertyId: current.id, status: { not: "annulee" }, checkIn: { lt: grid.gridEnd }, checkOut: { gt: grid.gridStart } },
    include: { client: { select: { lastName: true } } },
    orderBy: { checkIn: "asc" },
  });

  return (
    <div className="space-y-4">
      <PropertySwitcher all={all} currentId={current.id} href={(id) => `/menage/calendrier?mois=${grid.key}&logement=${id}`} />
      <CalendarGrid
        grid={grid}
        stays={reservations.map((r) => ({ ...r, label: `${r.client.lastName} · ${guests(r)}`, short: r.client.lastName }))}
        monthHref={(mo) => `/menage/calendrier?mois=${mo}${lg}`}
        todayHref="/menage/calendrier"
        stayHref={canExit ? (id) => `/menage/sorties/${id}` : null}
        addHref={null}
      />
    </div>
  );
}
