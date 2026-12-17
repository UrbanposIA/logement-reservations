import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { loadInventoryBoard } from "@/lib/inventory";
import { deeplReady } from "@/lib/deepl";
import { TranslateAll } from "@/components/translate/LangBar";
import { resolveProperty } from "@/lib/properties";
import PropertySwitcher from "@/app/proprio/PropertySwitcher";
import { CopyFromProperty } from "@/components/guest/CopyFromProperty";
import InventoryBoard from "./InventoryBoard";

export const metadata = { title: "Inventaire" };

export default async function InventairePage({ searchParams }: PageProps<"/proprio/inventaire">) {
  await connection();
  await requireOwner();
  const { logement } = await searchParams;
  const { all: properties, current } = await resolveProperty(typeof logement === "string" ? logement : null);
  if (!current) return <p className="text-stone-500">Ajoutez d&apos;abord un logement.</p>;
  const [{ families, archived }, deepl] = await Promise.all([loadInventoryBoard(current.id), deeplReady()]);
  const total = families.reduce((n, f) => n + f.items.length, 0);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Inventaire</h1>
          <p className="mt-1 text-sm text-stone-600">
            La liste que le client vérifie à son arrivée et le ménage au départ : {families.length} famille{families.length > 1 ? "s" : ""},{" "}
            {total} élément{total > 1 ? "s" : ""}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TranslateAll propertyId={current.id} deepl={deepl} />
          <a href={`/apercu/${current.id}`} target="_blank" rel="noreferrer" className="btn-secondary px-3 py-1.5 text-sm">
            Aperçu client ↗
          </a>
        </div>
      </div>
      <PropertySwitcher all={properties} currentId={current.id} href={(id) => `/proprio/inventaire?logement=${id}`} />
      {total === 0 && archived.length === 0 && (
        <CopyFromProperty what="inventaire" to={current.id} others={properties.filter((p) => p.id !== current.id)} />
      )}
      <InventoryBoard key={current.id} propertyId={current.id} initialFamilies={families} archived={archived} deepl={deepl} />
    </div>
  );
}
