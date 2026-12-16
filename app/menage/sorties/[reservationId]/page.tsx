import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/settings";
import { formatDayLong } from "@/lib/dates";
import { getActiveInventory, getPhotos, withItemPhotos } from "@/lib/guest/data";
import { exitOpensAt } from "@/lib/guest/exit-rules";
import { isFuture } from "@/lib/guest/format";
import { InventoryChecklist } from "@/components/guest/InventoryChecklist";

export const metadata = { title: "État des lieux de sortie" };

// État des lieux de sortie, fait par la personne du ménage après le départ des clients.
export default async function ExitInspectionPage({ params }: PageProps<"/menage/sorties/[reservationId]">) {
  const user = await requirePermission("sorties");
  const id = Number((await params).reservationId);
  if (!Number.isInteger(id)) notFound();

  const r = await prisma.reservation.findUnique({
    where: { id },
    include: {
      property: true,
      client: { select: { lastName: true } },
      inventoryChecks: true,
      inventorySubmission: true,
      exitChecks: true,
      exitSubmission: { include: { user: true } },
    },
  });
  if (!r || r.status === "annulee") notFound();

  const back = (
    user.role === "proprietaire" ? (
      <Link href={`/proprio/etats-des-lieux/${r.id}`} className="text-sm text-teal-700 hover:underline">
        ← État des lieux du séjour
      </Link>
    ) : (
      <Link href="/menage" className="text-sm text-teal-700 hover:underline">
        ← Départs
      </Link>
    )
  );
  const opensAt = exitOpensAt(r);
  if (isFuture(opensAt)) {
    return (
      <div className="space-y-3">
        {back}
        <div className="card text-sm text-stone-600">
          Départ le {formatDayLong(r.checkOut)}. L&apos;état des lieux de sortie sera possible à partir du{" "}
          {formatDayLong(opensAt)}.
        </div>
      </div>
    );
  }

  const [items, photos, problems] = await Promise.all([
    getActiveInventory(r.propertyId).then(withItemPhotos),
    getPhotos(r.id, "sortie"),
    prisma.anomaly.findMany({
      where: { reservationId: r.id, phase: "sortie", kind: "autre" },
      select: { id: true, title: true, comment: true },
      orderBy: { id: "asc" },
    }),
  ]);
  const entryHints = Object.fromEntries(
    r.inventoryChecks.map((c) => [c.itemId, { status: c.status, comment: c.comment }]),
  );

  return (
    <div className="space-y-5">
      {back}
      <header>
        <h1 className="text-2xl font-semibold">État des lieux de sortie</h1>
        <p className="mt-1 text-sm text-stone-600">
          {r.property.name} · séjour {r.client.lastName} · départ le {formatDayLong(r.checkOut)}
        </p>
        <p className="mt-2 text-sm text-stone-600">
          {r.inventorySubmission
            ? "Les remarques faites par le client à son arrivée sont indiquées sous chaque élément concerné."
            : "Le client n'a pas validé d'état des lieux d'entrée."}
        </p>
        {r.exitSubmission && (
          <p className="mt-2 text-sm text-emerald-700">
            Validé
            {r.exitSubmission.user ? ` par ${r.exitSubmission.user.name || r.exitSubmission.user.email}` : ""}.
          </p>
        )}
      </header>
      <InventoryChecklist
        target={{ kind: "sortie", reservationId: r.id }}
        items={items.map(({ id, category, name, expectedQty, photoUrl }) => ({ id, category, name, expectedQty, photoUrl }))}
        initialChecks={r.exitChecks.map(({ itemId, status, qty, comment }) => ({ itemId, status, qty, comment }))}
        photos={photos}
        locked={Boolean(r.exitSubmission)}
        entryHints={entryHints}
        problems={problems}
        defaultSignatureName={user.name}
      />
    </div>
  );
}
