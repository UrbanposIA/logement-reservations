import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { formatDayLong } from "@/lib/dates";
import { clientName } from "@/lib/format";
import { accessState } from "@/lib/access";
import { exitOpensAt } from "@/lib/guest/exit-rules";
import { isFuture } from "@/lib/guest/format";
import { OwnerReservationPanel } from "@/components/guest/OwnerReservationPanel";

export const metadata = { title: "État des lieux" };

export default async function InspectionDetailPage({ params }: PageProps<"/proprio/etats-des-lieux/[id]">) {
  await requireOwner();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const r = await prisma.reservation.findUnique({ where: { id }, include: { client: true, property: true, exitSubmission: { select: { id: true } } } });
  if (!r) notFound();
  const guestOpen = accessState(r) === "ouvert";
  const exitOpen = !isFuture(exitOpensAt(r)) && r.status !== "annulee";

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/proprio/etats-des-lieux" className="text-sm text-teal-700 hover:underline">← États des lieux</Link>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{clientName(r.client)}</h1>
          <p className="mt-1 text-sm text-stone-600">
            {r.property.name} · du {formatDayLong(r.checkIn)} au {formatDayLong(r.checkOut)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {guestOpen && (
            <a href={`/s/${r.accessToken}`} target="_blank" rel="noreferrer" className="btn-secondary px-3 py-1.5">Vue client ↗</a>
          )}
          {exitOpen && (
            <Link href={`/menage/sorties/${r.id}`} className="btn-primary px-3 py-1.5">
              {r.exitSubmission ? "Voir la sortie" : "Faire l'état des lieux de sortie"}
            </Link>
          )}
          <Link href={`/proprio/reservations/${r.id}`} className="btn-secondary px-3 py-1.5">Réservation</Link>
        </div>
      </header>
      <OwnerReservationPanel reservationId={r.id} showMessages={false} />
    </div>
  );
}
