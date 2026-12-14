import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import ClientForm from "../../ClientForm";

export const metadata = { title: "Modifier le client" };

export default async function EditClientPage({ params }: { params: Promise<{ id: string }> }) {
  await requireOwner();
  const id = Number((await params).id);
  const c = Number.isInteger(id) ? await prisma.client.findUnique({ where: { id } }) : null;
  if (!c) notFound();
  const initial = {
    id: String(c.id),
    firstName: c.firstName,
    lastName: c.lastName,
    email: c.email,
    phone: c.phone,
    address: c.address,
    language: c.language,
    notes: c.notes,
  };
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-5 text-2xl font-semibold">Modifier la fiche client</h1>
      <ClientForm initial={initial} />
    </div>
  );
}
