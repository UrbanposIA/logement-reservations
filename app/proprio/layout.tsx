import { requireOwner } from "@/lib/auth";
import { logout } from "@/app/connexion/actions";
import { countUnreadGuestMessages } from "@/lib/guest/owner-data";
import AppShell from "@/components/AppShell";
import { ownerLinks, roleLabel } from "@/lib/nav";

export default async function ProprioLayout({ children }: { children: React.ReactNode }) {
  const owner = await requireOwner();
  const unread = await countUnreadGuestMessages();
  return (
    <AppShell
      title="Mon logement"
      subtitle="Espace propriétaire"
      links={ownerLinks(unread)}
      user={{ name: owner.name, email: owner.email, roleLabel: roleLabel(owner.role) }}
      logout={logout}
    >
      {children}
    </AppShell>
  );
}
