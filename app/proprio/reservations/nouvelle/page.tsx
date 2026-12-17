import { requireOwner } from "@/lib/auth";
import { clientOptions } from "@/lib/clients";
import { addDays, parseDay, toDayString } from "@/lib/dates";
import ReservationForm from "../ReservationForm";
import { resolveProperty } from "@/lib/properties";

export const metadata = { title: "Nouvelle réservation" };

export default async function NewReservationPage({ searchParams }: { searchParams: Promise<{ arrivee?: string; client?: string; logement?: string }> }) {
  await requireOwner();
  const { arrivee, client, logement } = await searchParams;
  const [clients, { all, current }] = await Promise.all([clientOptions(), resolveProperty(logement)]);
  const checkIn = arrivee ? parseDay(arrivee) : null;
  const initial: Record<string, string> = {};
  if (current) initial.propertyId = String(current.id);
  if (checkIn) {
    initial.checkIn = toDayString(checkIn);
    initial.checkOut = toDayString(addDays(checkIn, 7));
  }
  if (client && clients.some((c) => String(c.id) === client)) {
    initial.clientId = client;
    initial.clientMode = "existant";
  }
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-5 text-2xl font-semibold">Nouvelle réservation</h1>
      <ReservationForm clients={clients} properties={all.map((p) => ({ id: p.id, label: p.name }))} initial={initial} depositHint={current?.depositAmount} />
    </div>
  );
}
