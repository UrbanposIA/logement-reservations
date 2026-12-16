import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { resolveProperty } from "@/lib/properties";
import { getCleanerPermissions } from "@/lib/settings";
import { ACCESS_LIMIT_DAYS, CLEANER_PERMISSIONS } from "@/lib/permissions";
import PropertySwitcher from "../PropertySwitcher";
import { saveAccessWindow, saveCleanerRights } from "./actions";

export const metadata = { title: "Paramètres" };

const OK_TEXT: Record<string, string> = {
  lien: "Fenêtre du lien client enregistrée.",
  droits: "Droits de l'équipe ménage enregistrés.",
};

export default async function SettingsPage({ searchParams }: PageProps<"/proprio/parametres">) {
  await requireOwner();
  const { logement, ok } = await searchParams;
  const [{ all, current }, perms, cleanerCount] = await Promise.all([
    resolveProperty(typeof logement === "string" ? logement : null),
    getCleanerPermissions(),
    prisma.user.count({ where: { role: "menage", active: true } }),
  ]);
  const okText = typeof ok === "string" ? OK_TEXT[ok] : undefined;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Paramètres</h1>
        <p className="mt-1 text-sm text-stone-600">Réglages du lien client et des droits de l&apos;équipe ménage.</p>
      </div>
      {okText && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{okText}</p>}

      <section className="card space-y-4">
        <div>
          <h2 className="font-semibold">Lien du client</h2>
          <p className="mt-1 text-sm text-stone-600">
            Période pendant laquelle le client peut ouvrir sa page (infos maison, état des lieux d&apos;entrée, messages).
            En dehors de ces dates, il voit seulement un message d&apos;attente. Vous, vous pouvez toujours ouvrir l&apos;aperçu
            depuis une réservation.
          </p>
        </div>
        {current ? (
          <>
            <PropertySwitcher all={all} currentId={current.id} href={(id) => `/proprio/parametres?logement=${id}`} />
            <form action={saveAccessWindow} className="space-y-4">
              <input type="hidden" name="propertyId" value={current.id} />
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="label">Ouverture, en jours avant l&apos;arrivée</span>
                  <input
                    type="number"
                    name="before"
                    min={0}
                    max={ACCESS_LIMIT_DAYS}
                    required
                    defaultValue={current.guestDaysBefore}
                    className="input"
                  />
                  <span className="mt-1 block text-xs text-stone-500">0 = le jour de l&apos;arrivée.</span>
                </label>
                <label className="block">
                  <span className="label">Fermeture, en jours après le départ</span>
                  <input
                    type="number"
                    name="after"
                    min={0}
                    max={ACCESS_LIMIT_DAYS}
                    required
                    defaultValue={current.guestDaysAfter}
                    className="input"
                  />
                  <span className="mt-1 block text-xs text-stone-500">0 = fermé à la fin du jour du départ.</span>
                </label>
              </div>
              <button className="btn-primary">Enregistrer{all.length > 1 ? ` pour ${current.name}` : ""}</button>
            </form>
          </>
        ) : (
          <p className="text-sm text-stone-500">Ajoutez d&apos;abord un logement.</p>
        )}
      </section>

      <section className="card space-y-4">
        <div>
          <h2 className="font-semibold">Droits de l&apos;équipe ménage</h2>
          <p className="mt-1 text-sm text-stone-600">
            Ce que les comptes ménage peuvent voir ou faire. Le réglage vaut pour tous les comptes ménage
            ({cleanerCount} actif{cleanerCount > 1 ? "s" : ""}, à gérer dans{" "}
            <Link href="/proprio/equipe" className="text-teal-700 hover:underline">Équipe</Link>). Ils ne peuvent jamais modifier les
            réservations, les clients, les infos maison ni l&apos;inventaire.
          </p>
        </div>
        <form action={saveCleanerRights} className="space-y-3">
          <ul className="space-y-2">
            {CLEANER_PERMISSIONS.map((p) => (
              <li key={p.key}>
                <label className="flex cursor-pointer items-start gap-3 rounded-lg p-2 hover:bg-stone-50">
                  <input
                    type="checkbox"
                    name="perm"
                    value={p.key}
                    defaultChecked={perms.includes(p.key)}
                    className="mt-1 h-4 w-4 accent-teal-700"
                  />
                  <span>
                    <span className="block font-medium">{p.label}</span>
                    <span className="block text-sm text-stone-500">{p.help}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <button className="btn-primary">Enregistrer les droits</button>
        </form>
      </section>
    </div>
  );
}
