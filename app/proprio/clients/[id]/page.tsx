import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { formatDayShort, nights } from "@/lib/dates";
import { clientName, guests, shownStatus, STATUS_BADGE, STATUS_LABEL } from "@/lib/format";
import { deleteClient } from "../../actions";
import ConfirmButton from "../../ConfirmButton";

export const metadata = { title: "Fiche client" };

const LANG: Record<string, string> = { fr: "Français", nl: "Néerlandais", en: "Anglais", de: "Allemand", autre: "Autre" };

export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  await requireOwner();
  const id = Number((await params).id);
  const { erreur } = await searchParams;
  const c = Number.isInteger(id)
    ? await prisma.client.findUnique({ where: { id }, include: { reservations: { orderBy: { checkIn: "desc" } } } })
    : null;
  if (!c) notFound();

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link href="/proprio/clients" className="text-sm text-teal-700 hover:underline">← Clients</Link>
        <h1 className="mt-1 text-2xl font-semibold">{clientName(c)}</h1>
      </div>

      {erreur === "reservations" && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Cette fiche a des réservations : supprimez-les d&apos;abord, ou gardez la fiche.
        </p>
      )}

      <section className="card grid gap-3 text-sm sm:grid-cols-2">
        <div><div className="text-stone-500">E-mail</div>{c.email ? <a href={`mailto:${c.email}`} className="hover:underline">{c.email}</a> : "—"}</div>
        <div><div className="text-stone-500">Téléphone</div>{c.phone ? <a href={`tel:${c.phone}`} className="hover:underline">{c.phone}</a> : "—"}</div>
        <div><div className="text-stone-500">Adresse</div>{c.address || "—"}</div>
        <div><div className="text-stone-500">Langue</div>{LANG[c.language] ?? c.language}</div>
        {c.notes && <div className="sm:col-span-2"><div className="text-stone-500">Notes privées</div><p className="whitespace-pre-wrap">{c.notes}</p></div>}
      </section>

      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Séjours ({c.reservations.length})</h2>
          <Link href={`/proprio/reservations/nouvelle?client=${c.id}`} className="btn-primary">+ Nouvelle réservation pour ce client</Link>
        </div>
        {c.reservations.length === 0 ? (
          <p className="text-sm text-stone-500">Aucun séjour pour l&apos;instant.</p>
        ) : (
          <ul className="divide-y divide-stone-100 text-sm">
            {c.reservations.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                <Link href={`/proprio/reservations/${r.id}`} className="text-teal-800 hover:underline">
                  {formatDayShort(r.checkIn)} → {formatDayShort(r.checkOut)} · {nights(r.checkIn, r.checkOut)} nuits · {guests(r)}
                </Link>
                <span className={`rounded-full px-2 py-0.5 text-xs ring-1 ${STATUS_BADGE[shownStatus(r)]}`}>{STATUS_LABEL[shownStatus(r)]}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex flex-wrap gap-3">
        <Link href={`/proprio/clients/${c.id}/modifier`} className="btn-primary">Modifier la fiche</Link>
        <form action={deleteClient.bind(null, c.id)}>
          <ConfirmButton className="btn-danger" message="Supprimer définitivement cette fiche client ?">Supprimer</ConfirmButton>
        </form>
      </div>
    </div>
  );
}
