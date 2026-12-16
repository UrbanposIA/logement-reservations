import { requireCleaner } from "@/lib/auth";
import { logout } from "@/app/connexion/actions";
import { getOwnerAlerts } from "@/lib/notifications";
import AppShell from "@/components/AppShell";
import { cleanerLinks, ownerLinks, roleLabel } from "@/lib/nav";
import { getCleanerPermissions } from "@/lib/settings";

// Espace ménage. Un propriétaire qui y passe (état des lieux de sortie) garde son menu habituel.
export default async function MenageLayout({ children }: { children: React.ReactNode }) {
  const user = await requireCleaner();
  const owner = user.role === "proprietaire";
  const alerts = owner ? await getOwnerAlerts() : null;
  const links = alerts ? ownerLinks(alerts.messages, alerts.anomalies + alerts.exitsToClose) : cleanerLinks(await getCleanerPermissions());
  return (
    <AppShell
      title={owner ? "Mon logement" : "Ménage"}
      subtitle={owner ? "Espace propriétaire" : "Espace équipe"}
      links={links}
      user={{ name: user.name, email: user.email, roleLabel: roleLabel(user.role) }}
      logout={logout}
    >
      <div className="mx-auto max-w-4xl">{children}</div>
    </AppShell>
  );
}
