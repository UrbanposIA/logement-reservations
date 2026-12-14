import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import PropertyForm from "./PropertyForm";

export const metadata = { title: "Logements" };

export default async function PropertiesPage() {
  await requireOwner();
  const properties = await prisma.property.findMany({
    orderBy: { id: "asc" },
    include: { _count: { select: { reservations: true } } },
  });
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="text-2xl font-semibold">Logements</h1>
      <p className="text-sm text-stone-600">
        Chaque logement a son calendrier, ses infos maison et son inventaire. Les fiches clients sont communes.
      </p>
      {properties.map((p) => (
        <section key={p.id} className="card space-y-2">
          <div className="text-xs text-stone-500">{p._count.reservations} réservation{p._count.reservations > 1 ? "s" : ""}</div>
          <PropertyForm initial={{ id: p.id, name: p.name, address: p.address }} />
        </section>
      ))}
      <section className="card space-y-3">
        <h2 className="font-semibold">Ajouter un logement</h2>
        <PropertyForm />
      </section>
    </div>
  );
}
