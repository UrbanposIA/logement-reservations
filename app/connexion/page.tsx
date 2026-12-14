import { redirect } from "next/navigation";
import { getOwner } from "@/lib/auth";
import LoginForm from "./LoginForm";

export const metadata = { title: "Connexion" };

export default async function ConnexionPage() {
  if (await getOwner()) redirect("/proprio");
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-sm">
        <h1 className="mb-1 text-xl font-semibold">Espace propriétaire</h1>
        <p className="mb-6 text-sm text-stone-500">Connectez-vous pour gérer les réservations.</p>
        <LoginForm />
      </div>
    </main>
  );
}
