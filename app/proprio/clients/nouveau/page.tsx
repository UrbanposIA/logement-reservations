import { requireOwner } from "@/lib/auth";
import ClientForm from "../ClientForm";

export const metadata = { title: "Nouveau client" };

export default async function NewClientPage() {
  await requireOwner();
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-5 text-2xl font-semibold">Nouveau client</h1>
      <ClientForm />
    </div>
  );
}
