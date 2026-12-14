import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { setUserActive } from "../actions";
import { CleanerForm, ResetPasswordForm } from "./forms";

export const metadata = { title: "Équipe" };

export default async function TeamPage() {
  await requireOwner();
  const cleaners = await prisma.user.findMany({ where: { role: "menage" }, orderBy: { createdAt: "asc" } });
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="text-2xl font-semibold">Équipe ménage</h1>
      <p className="text-sm text-stone-600">
        Ces comptes se connectent sur la même page que vous. Ils voient seulement les départs et font l&apos;état des
        lieux de sortie : pas d&apos;accès aux clients, aux prix ni aux messages.
      </p>
      <section className="card space-y-3">
        <h2 className="font-semibold">Ajouter une personne</h2>
        <CleanerForm />
      </section>
      {cleaners.map((u) => (
        <section key={u.id} className={`card space-y-3 ${u.active ? "" : "opacity-60"}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-medium">{u.name || u.email}</div>
              <div className="text-sm text-stone-500">{u.email}{u.active ? "" : " · désactivé"}</div>
            </div>
            <form action={setUserActive.bind(null, u.id, !u.active)}>
              <button className={u.active ? "btn-danger" : "btn-secondary"}>{u.active ? "Désactiver" : "Réactiver"}</button>
            </form>
          </div>
          {u.active && <ResetPasswordForm userId={u.id} />}
        </section>
      ))}
    </div>
  );
}
