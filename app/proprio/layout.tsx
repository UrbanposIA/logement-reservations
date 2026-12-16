import { requireOwner } from "@/lib/auth";
import { logout } from "@/app/connexion/actions";
import { countUnreadGuestMessages } from "@/lib/guest/owner-data";
import { countOpenAnomalies } from "@/lib/guest/anomalies";
import AppShell from "@/components/AppShell";
import { ownerLinks, roleLabel } from "@/lib/nav";

export default async function ProprioLayout({ children }: { children: React.ReactNode }) {
  const owner = await requireOwner();
  const [unread, anomalies] = await Promise.all([countUnreadGuestMessages(), countOpenAnomalies()]);
  return (
    <AppShell
      title="Mon logement"
      subtitle="Espace propriétaire"
      links={ownerLinks(unread, anomalies)}
      user={{ name: owner.name, email: owner.email, roleLabel: roleLabel(owner.role) }}
      logout={logout}
    >
      {children}
    </AppShell>
  );
}
