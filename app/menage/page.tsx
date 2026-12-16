import Link from "next/link";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { requireCleaner } from "@/lib/auth";
import { permissionsFor } from "@/lib/settings";
import { CLEANER_PERMISSIONS } from "@/lib/permissions";
import { addDays, formatDayLong, toDayString, todayUTC } from "@/lib/dates";
import { guests } from "@/lib/format";

export const metadata = { title: "États des lieux de sortie" };

// Départs de J-7 à J+21 : la personne du ménage choisit le séjour et fait l'état des lieux de sortie.
export default async function DeparturesPage() {
  const user = await requireCleaner();
  const perms = await permissionsFor(user);
  if (!perms.includes("sorties")) {
    // Pas d'états des lieux pour ce compte : première page autorisée, sinon message.
    const first = CLEANER_PERMISSIONS.find((p) => perms.includes(p.key));
    if (first) redirect(first.href);
    return (
      <div className="card mx-auto max-w-md text-center text-stone-600">
        Votre compte n&apos;a encore accès à aucune page. Demandez au propriétaire de vous donner des droits.
      </div>
    );
  }
  const today = todayUTC();
  const departures = await prisma.reservation.findMany({
    where: { status: { not: "annulee" }, checkOut: { gte: addDays(today, -7), lte: addDays(today, 21) } },
    include: { property: true, client: { select: { lastName: true } }, exitSubmission: { select: { id: true } } },
    orderBy: { checkOut: "asc" },
  });
  const multi = new Set(departures.map((r) => r.propertyId)).size > 1 || (await prisma.property.count()) > 1;
  const upcoming = departures.filter((r) => r.checkOut >= today);
  const past = departures.filter((r) => r.checkOut < today).reverse();

  const Row = ({ r }: { r: (typeof departures)[number] }) => {
    const isToday = toDayString(r.checkOut) === toDayString(today);
    return (
      <li>
        <Link href={`/menage/sorties/${r.id}`} className="flex items-center justify-between gap-3 rounded-lg p-3 hover:bg-stone-50">
          <div>
            <div className="font-medium">
              {formatDayLong(r.checkOut)}
              {isToday && <span className="ml-2 rounded-full bg-teal-50 px-2 text-xs text-teal-800">aujourd&apos;hui</span>}
            </div>
            <div className="text-sm text-stone-500">
              {multi && <>{r.property.name} · </>}Séjour {r.client.lastName} · {guests(r)}
              {r.property.checkOutTime && <> · départ avant {r.property.checkOutTime}</>}
            </div>
          </div>
          {r.exitSubmission ? (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-sm text-emerald-800">Fait ✓</span>
          ) : (
            <span className="text-sm text-teal-700">État des lieux →</span>
          )}
        </Link>
      </li>
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">États des lieux de sortie</h1>
        <p className="mt-1 text-sm text-stone-600">Choisissez le départ pour faire l&apos;état des lieux après le passage des clients.</p>
      </div>
      <section className="card p-2">
        <h2 className="px-3 pt-2 text-sm font-semibold text-stone-700">À venir</h2>
        {upcoming.length === 0 ? <p className="p-3 text-sm text-stone-500">Aucun départ dans les 3 prochaines semaines.</p> : (
          <ul className="divide-y divide-stone-100">{upcoming.map((r) => <Row key={r.id} r={r} />)}</ul>
        )}
      </section>
      {past.length > 0 && (
        <section className="card p-2">
          <h2 className="px-3 pt-2 text-sm font-semibold text-stone-700">7 derniers jours</h2>
          <ul className="divide-y divide-stone-100">{past.map((r) => <Row key={r.id} r={r} />)}</ul>
        </section>
      )}
    </div>
  );
}
