import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { clientOptions } from "@/lib/clients";
import { toDayString } from "@/lib/dates";
import ReservationForm from "../../ReservationForm";
import { listProperties } from "@/lib/properties";
import { centsToInput } from "@/lib/money";

export const metadata = { title: "Modifier la réservation" };

export default async function EditReservationPage({ params }: { params: Promise<{ id: string }> }) {
  await requireOwner();
  const id = Number((await params).id);
  const r = Number.isInteger(id) ? await prisma.reservation.findUnique({ where: { id } }) : null;
  if (!r) notFound();
  const [clients, properties] = await Promise.all([clientOptions(), listProperties()]);
  const initial = {
    id: String(r.id),
    clientMode: "existant",
    propertyId: String(r.propertyId),
    clientId: String(r.clientId),
    checkIn: toDayString(r.checkIn),
    checkOut: toDayString(r.checkOut),
    adults: String(r.adults),
    children: String(r.children),
    status: r.status,
    price: r.price,
    total: centsToInput(r.totalCents),
    deposit: centsToInput(r.depositCents),
    accessCode: r.accessCode,
    notes: r.notes,
  };
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-5 text-2xl font-semibold">Modifier la réservation</h1>
      <ReservationForm clients={clients} properties={properties.map((p) => ({ id: p.id, label: p.name }))} initial={initial} depositHint={properties.find((p) => p.id === r.propertyId)?.depositAmount} />
    </div>
  );
}
