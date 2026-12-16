import { requireOwner } from "@/lib/auth";
import { logout } from "@/app/connexion/actions";
import { getOwnerAlerts } from "@/lib/notifications";
import AppShell from "@/components/AppShell";
import { ownerLinks, roleLabel } from "@/lib/nav";

export default async function ProprioLayout({ children }: { children: React.ReactNode }) {
  const owner = await requireOwner();
  const alerts = await getOwnerAlerts();
  return (
    <AppShell
      title="Mon logement"
      subtitle="Espace propriétaire"
      links={ownerLinks(alerts.messages, alerts.anomalies + alerts.exitsToClose)}
      user={{ name: owner.name, email: owner.email, roleLabel: roleLabel(owner.role) }}
      logout={logout}
    >
      {children}
    </AppShell>
  );
}
