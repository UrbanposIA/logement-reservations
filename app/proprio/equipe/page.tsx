import { prisma } from "@/lib/db";
import { memberOfCurrentOrg } from "@/lib/members";
import { requireOwner } from "@/lib/auth";
import { setUserActive } from "../actions";
import { AccountForm, ResetPasswordForm } from "./forms";

export const metadata = { title: "Équipe" };

type Account = { id: number; name: string; email: string; active: boolean };

export default async function TeamPage() {
  const me = await requireOwner();
  const users = await prisma.user.findMany({ where: await memberOfCurrentOrg(), orderBy: { createdAt: "asc" } });
  const owners = users.filter((u) => u.role !== "menage");
  const cleaners = users.filter((u) => u.role === "menage");

  const Row = ({ u }: { u: Account }) => (
    <li className={`space-y-3 py-4 first:pt-0 last:pb-0 ${u.active ? "" : "opacity-60"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-sm font-semibold uppercase text-stone-600">
            {(u.name || u.email).slice(0, 1)}
          </span>
          <div>
            <div className="font-medium">
              {u.name || u.email}
              {u.id === me.id && <span className="ml-2 rounded-full bg-teal-50 px-2 py-0.5 text-xs text-teal-800">vous</span>}
            </div>
            <div className="text-sm text-stone-500">{u.email}{u.active ? "" : " · désactivé"}</div>
          </div>
        </div>
        {u.id !== me.id && (
          <form action={setUserActive.bind(null, u.id, !u.active)}>
            <button className={u.active ? "btn-danger" : "btn-secondary"}>{u.active ? "Désactiver" : "Réactiver"}</button>
          </form>
        )}
      </div>
      {u.active && u.id !== me.id && <ResetPasswordForm userId={u.id} />}
    </li>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Équipe</h1>
        <p className="mt-1 text-sm text-stone-600">Tous ces comptes se connectent sur la même page de connexion.</p>
      </div>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">Propriétaires</h2>
          <p className="text-sm text-stone-600">Accès complet : calendrier, réservations, clients, messages, réglages et équipe.</p>
        </div>
        <ul className="card divide-y divide-stone-100">{owners.map((u) => <Row key={u.id} u={u} />)}</ul>
        <details className="card">
          <summary className="cursor-pointer font-medium text-teal-800">+ Ajouter un propriétaire</summary>
          <div className="mt-4"><AccountForm role="proprietaire" /></div>
        </details>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">Équipe ménage</h2>
          <p className="text-sm text-stone-600">
            Voient seulement les départs et font l&apos;état des lieux de sortie : pas d&apos;accès aux clients, aux prix ni aux messages.
          </p>
        </div>
        {cleaners.length > 0 && <ul className="card divide-y divide-stone-100">{cleaners.map((u) => <Row key={u.id} u={u} />)}</ul>}
        <details className="card" open={cleaners.length === 0}>
          <summary className="cursor-pointer font-medium text-teal-800">+ Ajouter une personne au ménage</summary>
          <div className="mt-4"><AccountForm role="menage" /></div>
        </details>
      </section>
    </div>
  );
}
