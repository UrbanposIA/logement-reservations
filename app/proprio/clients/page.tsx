import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { formatDayShort } from "@/lib/dates";
import { clientName } from "@/lib/format";

export const metadata = { title: "Clients" };

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireOwner();
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const clients = await prisma.client.findMany({
    where: q
      ? { OR: [{ lastName: { contains: q } }, { firstName: { contains: q } }, { email: { contains: q } }, { phone: { contains: q } }] }
      : undefined,
    include: { reservations: { select: { checkIn: true }, orderBy: { checkIn: "desc" }, where: { status: { not: "annulee" } } } },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    take: 500,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Clients</h1>
        <Link href="/proprio/clients/nouveau" className="btn-primary">+ Nouveau client</Link>
      </div>
      <form className="flex max-w-md gap-2">
        <input name="q" defaultValue={q} placeholder="Rechercher par nom, e-mail, téléphone…" className="input" />
        <button className="btn-secondary">Chercher</button>
      </form>
      <div className="card overflow-x-auto p-0">
        {clients.length === 0 ? (
          <p className="p-5 text-sm text-stone-500">{q ? "Aucun client trouvé." : "Aucune fiche client pour l'instant."}</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 text-xs text-stone-500">
              <tr><th className="px-4 py-2 font-medium">Nom</th><th className="px-4 py-2 font-medium">Contact</th><th className="px-4 py-2 font-medium">Séjours</th><th className="px-4 py-2 font-medium">Dernier séjour</th></tr>
            </thead>
            <tbody>
              {clients.map((c) => (
                <tr key={c.id} className="border-b border-stone-100 last:border-0 hover:bg-stone-50">
                  <td className="px-4 py-2.5"><Link href={`/proprio/clients/${c.id}`} className="font-medium text-teal-800 hover:underline">{clientName(c)}</Link></td>
                  <td className="px-4 py-2.5 text-stone-600">{[c.email, c.phone].filter(Boolean).join(" · ")}</td>
                  <td className="px-4 py-2.5">{c.reservations.length}</td>
                  <td className="px-4 py-2.5 text-stone-600">{c.reservations[0] ? formatDayShort(c.reservations[0].checkIn) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
