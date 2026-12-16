import { connection } from "next/server";
import { getHouseInfoWithImages } from "@/lib/guest/data";
import { resolveProperty } from "@/lib/properties";
import { requirePermission } from "@/lib/settings";
import { RichText } from "@/components/guest/RichText";
import { SectionIcon } from "@/lib/icons";
import PropertySwitcher from "@/app/proprio/PropertySwitcher";

export const metadata = { title: "Infos maison" };

// Infos maison en lecture seule pour l'équipe ménage.
export default async function CleanerHousePage({ searchParams }: PageProps<"/menage/maison">) {
  await connection();
  await requirePermission("maison");
  const { logement } = await searchParams;
  const { all, current } = await resolveProperty(typeof logement === "string" ? logement : null);
  if (!current) return <p className="text-stone-500">Aucun logement.</p>;
  const { sections, images } = await getHouseInfoWithImages(current.id);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Infos maison</h1>
      <PropertySwitcher all={all} currentId={current.id} href={(id) => `/menage/maison?logement=${id}`} />
      {sections.length === 0 && <p className="text-stone-500">Aucune information pour l&apos;instant.</p>}
      {sections.map((s) => (
        <details key={s.id} className="group rounded-2xl border border-stone-200 bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-medium">
            <span className="flex items-center gap-3">
              {s.icon && (
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-100">
                  <SectionIcon icon={s.icon} className="text-lg" />
                </span>
              )}
              {s.title}
            </span>
            <span className="text-stone-400 transition group-open:rotate-180">⌄</span>
          </summary>
          <div className="border-t border-stone-100 px-4 py-3 text-stone-700">
            <RichText text={s.body} images={images} />
          </div>
        </details>
      ))}
    </div>
  );
}
