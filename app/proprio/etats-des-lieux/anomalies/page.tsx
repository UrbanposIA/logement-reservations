import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { getAnomalies } from "@/lib/edl-data";
import { countOpenAnomalies } from "@/lib/guest/anomalies";
import { AnomalyCard } from "@/components/edl/AnomalyCard";
import { EdlTabs } from "@/components/edl/ui";
import { resolvePropertyFilter } from "@/lib/properties";
import PropertySwitcher from "@/app/proprio/PropertySwitcher";

export const metadata = { title: "Anomalies" };

// Alertes : objets manquants ou abîmés et autres problèmes signalés pendant les états des lieux.
export default async function AnomaliesPage({ searchParams }: PageProps<"/proprio/etats-des-lieux/anomalies">) {
  await requireOwner();
  const sp = await searchParams;
  const done = sp.vue === "traitees";
  const { all, current, multi } = await resolvePropertyFilter(sp.logement);
  const lgq = multi && current ? `logement=${current.id}` : "";
  const base = `/proprio/etats-des-lieux/anomalies${done ? "?vue=traitees&" : "?"}`;
  const [list, openCount] = await Promise.all([
    getAnomalies({ status: done ? "traitee" : "ouverte", ...(current ? { propertyId: current.id } : {}) }),
    countOpenAnomalies(current?.id),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">États des lieux</h1>
        <p className="mt-1 text-sm text-stone-600">
          Chaque objet signalé manquant ou abîmé, à l&apos;entrée comme à la sortie, devient une alerte ici jusqu&apos;à ce que
          vous la marquiez comme traitée.
        </p>
      </div>
      <EdlTabs active="anomalies" openAnomalies={openCount} query={lgq} />
      <PropertySwitcher all={all} currentId={current?.id} href={(id) => `${base}logement=${id}`} allHref={base.slice(0, -1)} />
      <div className="flex gap-4 text-sm">
        <Link href={`/proprio/etats-des-lieux/anomalies${lgq ? `?${lgq}` : ""}`} className={!done ? "font-semibold text-stone-900" : "text-stone-500 hover:underline"}>
          À traiter ({openCount})
        </Link>
        <Link href={`/proprio/etats-des-lieux/anomalies?vue=traitees${lgq ? `&${lgq}` : ""}`} className={done ? "font-semibold text-stone-900" : "text-stone-500 hover:underline"}>
          Traitées
        </Link>
      </div>
      {list.length === 0 ? (
        <p className="card text-sm text-stone-500">{done ? "Aucune anomalie traitée." : "Aucune anomalie à traiter."}</p>
      ) : (
        <ul className="space-y-3">
          {list.map((a) => (
            <AnomalyCard key={a.id} a={a} showProperty={multi && !current} />
          ))}
        </ul>
      )}
    </div>
  );
}
