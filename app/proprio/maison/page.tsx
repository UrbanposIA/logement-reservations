import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { getHouseInfoWithImages } from "@/lib/guest/data";
import { resolveProperty } from "@/lib/properties";
import PropertySwitcher from "@/app/proprio/PropertySwitcher";
import { CopyFromProperty } from "@/components/guest/CopyFromProperty";
import HouseInfoBoard from "./HouseInfoBoard";

export const metadata = { title: "Infos maison" };

export default async function MaisonPage({ searchParams }: PageProps<"/proprio/maison">) {
  await connection();
  await requireOwner();
  const { logement } = await searchParams;
  const { all, current } = await resolveProperty(typeof logement === "string" ? logement : null);
  if (!current) return <p className="text-stone-500">Ajoutez d&apos;abord un logement.</p>;
  const { sections, images } = await getHouseInfoWithImages(current.id);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Infos maison</h1>
          <p className="mt-1 text-sm text-stone-600">
            Ces sections s&apos;affichent sur la page de chaque client, dans cet ordre. Faites-les glisser par la poignée pour les réordonner ;
            cliquez sur une section pour la modifier.
          </p>
        </div>
        <a href={`/apercu/${current.id}`} target="_blank" rel="noreferrer" className="btn-secondary px-3 py-1.5 text-sm">
          Aperçu client ↗
        </a>
      </div>

      <PropertySwitcher all={all} currentId={current.id} href={(id) => `/proprio/maison?logement=${id}`} />
      {sections.length === 0 && (
        <CopyFromProperty what="maison" to={current.id} others={all.filter((p) => p.id !== current.id)} />
      )}

      <HouseInfoBoard
        key={current.id}
        propertyId={current.id}
        initial={sections.map(({ id, title, icon, body }) => ({ id, title, icon, body }))}
        initialImages={images}
      />
    </div>
  );
}
