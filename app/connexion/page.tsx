import { redirect } from "next/navigation";
import { getUser, homeFor } from "@/lib/auth";
import LoginForm from "./LoginForm";

export const metadata = { title: "Connexion" };

export default async function ConnexionPage() {
  const user = await getUser();
  if (user) redirect(homeFor(user));
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-sm">
        <h1 className="mb-1 text-xl font-semibold">Connexion</h1>
        <p className="mb-6 text-sm text-stone-500">Espace propriétaire et ménage.</p>
        <LoginForm />
      </div>
    </main>
  );
}
