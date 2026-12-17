import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { getPropertyGallery, repairHeicGallery } from "@/lib/guest/data";
import PropertyForm from "./PropertyForm";
import PropertyPhotos from "./PropertyPhotos";
import DeletePropertyButton from "./DeletePropertyButton";

export const metadata = { title: "Logements" };
// La conversion des anciennes photos HEIC peut prendre quelques secondes.
export const maxDuration = 60;

export default async function PropertiesPage() {
  await requireOwner();
  const properties = await prisma.property.findMany({
    orderBy: { id: "asc" },
    include: { _count: { select: { reservations: true, houseInfoSections: true, inventoryItems: { where: { active: true } } } } },
  });
  for (const p of properties) await repairHeicGallery(p.id);
  const galleries = await Promise.all(properties.map((p) => getPropertyGallery(p.id)));
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Logements</h1>
        <p className="mt-1 text-sm text-stone-600">
          Chaque logement a son calendrier, ses infos maison, son inventaire et ses photos. Les fiches clients sont communes.
        </p>
      </div>
      {properties.map((p, i) => (
        <section key={p.id} className="card space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs text-stone-500">{p._count.reservations} réservation{p._count.reservations > 1 ? "s" : ""}</div>
              <a href={`/apercu/${p.id}`} target="_blank" rel="noreferrer" className="btn-secondary px-3 py-1.5 text-sm">
                Aperçu client ↗
              </a>
            </div>
            <PropertyForm initial={{ id: p.id, name: p.name, address: p.address }} />
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <Link href={`/proprio/maison?logement=${p.id}`} className="btn-secondary px-3 py-1.5">
              Infos maison ({p._count.houseInfoSections} section{p._count.houseInfoSections > 1 ? "s" : ""})
            </Link>
            <Link href={`/proprio/inventaire?logement=${p.id}`} className="btn-secondary px-3 py-1.5">
              Inventaire ({p._count.inventoryItems} élément{p._count.inventoryItems > 1 ? "s" : ""})
            </Link>
            <Link href={`/proprio?logement=${p.id}`} className="btn-secondary px-3 py-1.5">Calendrier</Link>
          </div>
          <div className="border-t border-stone-100 pt-4">
            <PropertyPhotos propertyId={p.id} initial={galleries[i]} />
          </div>
          <div className="border-t border-stone-100 pt-4">
            <DeletePropertyButton id={p.id} name={p.name} reservations={p._count.reservations} />
          </div>
        </section>
      ))}
      <section className="card space-y-3">
        <h2 className="font-semibold">Ajouter un logement</h2>
        <p className="text-sm text-stone-600">
          Dès qu&apos;il y a deux logements, un choix de logement apparaît sur le calendrier, les réservations, les états des
          lieux, les infos maison et l&apos;inventaire. Les infos maison et l&apos;inventaire d&apos;un nouveau logement peuvent
          être copiés depuis un logement existant.
        </p>
        <PropertyForm />
      </section>
    </div>
  );
}
