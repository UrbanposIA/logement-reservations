import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { logout } from "@/app/connexion/actions";
import NavLinks from "./NavLinks";
import { countUnreadGuestMessages } from "@/lib/guest/owner-data";

export default async function ProprioLayout({ children }: { children: React.ReactNode }) {
  const owner = await requireOwner();
  const unread = await countUnreadGuestMessages();
  return (
    <div className="min-h-screen">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/proprio" className="font-semibold text-teal-800">Mon logement</Link>
          <NavLinks unread={unread} />
          <div className="ml-auto flex items-center gap-3 text-sm text-stone-500">
            <span className="hidden sm:inline">{owner.email}</span>
            <form action={logout}>
              <button className="text-stone-600 underline-offset-2 hover:underline">Déconnexion</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
