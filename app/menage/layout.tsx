import Link from "next/link";
import { requireCleaner } from "@/lib/auth";
import { logout } from "@/app/connexion/actions";

export default async function MenageLayout({ children }: { children: React.ReactNode }) {
  const user = await requireCleaner();
  return (
    <div className="min-h-screen">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-4 py-3">
          <Link href="/menage" className="font-semibold text-teal-800">Ménage</Link>
          {user.role === "proprietaire" && (
            <Link href="/proprio" className="text-sm text-stone-600 hover:underline">← Espace propriétaire</Link>
          )}
          <div className="ml-auto flex items-center gap-3 text-sm text-stone-500">
            <span className="hidden sm:inline">{user.name || user.email}</span>
            <form action={logout}>
              <button className="text-stone-600 underline-offset-2 hover:underline">Déconnexion</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
    </div>
  );
}
