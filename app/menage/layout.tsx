import { requireCleaner } from "@/lib/auth";
import { logout } from "@/app/connexion/actions";
import { countUnreadGuestMessages } from "@/lib/guest/owner-data";
import AppShell from "@/components/AppShell";
import { cleanerLinks, ownerLinks, roleLabel } from "@/lib/nav";

// Espace ménage. Un propriétaire qui y passe (état des lieux de sortie) garde son menu habituel.
export default async function MenageLayout({ children }: { children: React.ReactNode }) {
  const user = await requireCleaner();
  const owner = user.role === "proprietaire";
  const links = owner ? ownerLinks(await countUnreadGuestMessages()) : cleanerLinks;
  return (
    <AppShell
      title={owner ? "Mon logement" : "Ménage"}
      subtitle={owner ? "Espace propriétaire" : "États des lieux de sortie"}
      links={links}
      user={{ name: user.name, email: user.email, roleLabel: roleLabel(user.role) }}
      logout={logout}
    >
      <div className="mx-auto max-w-3xl">{children}</div>
    </AppShell>
  );
}
