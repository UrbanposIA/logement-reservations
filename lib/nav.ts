import type { NavLink } from "@/components/AppShell";
import type { CleanerPermission } from "@/lib/permissions";

/** Menu de l'espace propriétaire. */
export function ownerLinks(unread: number, anomalies = 0): NavLink[] {
  return [
    { href: "/proprio", label: "Calendrier", icon: "calendar", exact: true },
    { href: "/proprio/reservations", label: "Réservations", icon: "list" },
    { href: "/proprio/clients", label: "Clients", icon: "users" },
    { href: "/proprio/statistiques", label: "Statistiques", icon: "chart" },
    { href: "/proprio/etats-des-lieux", label: "États des lieux", icon: "clipboard", also: ["/menage"], badge: anomalies },
    { href: "/proprio/menage", label: "Ménage", icon: "broom" },
    { href: "/proprio/messages", label: "Messages", icon: "messages", badge: unread },
    { href: "/proprio/maison", label: "Infos maison", icon: "info" },
    { href: "/proprio/inventaire", label: "Inventaire", icon: "package" },
    { href: "/proprio/logements", label: "Logements", icon: "building" },
    { href: "/proprio/equipe", label: "Équipe", icon: "team" },
    { href: "/proprio/parametres", label: "Paramètres", icon: "settings" },
  ];
}

/** Menu des comptes ménage, selon les droits choisis dans Paramètres. */
export function cleanerLinks(perms: CleanerPermission[]): NavLink[] {
  const all: [CleanerPermission, NavLink][] = [
    ["sorties", { href: "/menage", label: "États des lieux de sortie", icon: "clipboard", exact: true, also: ["/menage/sorties"] }],
    ["planning", { href: "/menage/planning", label: "Planning ménage", icon: "broom" }],
    ["calendrier", { href: "/menage/calendrier", label: "Calendrier", icon: "calendar" }],
    ["maison", { href: "/menage/maison", label: "Infos maison", icon: "info" }],
    ["inventaire", { href: "/menage/inventaire", label: "Inventaire", icon: "package" }],
    ["messages", { href: "/menage/messages", label: "Messages des clients", icon: "messages" }],
  ];
  const links = all.filter(([p]) => perms.includes(p)).map(([, l]) => l);
  // Alertes sur le téléphone : seulement pour qui répond aux messages des clients.
  if (perms.includes("messages")) links.push({ href: "/menage/telephone", label: "Alertes", icon: "bell" });
  return links;
}

export const roleLabel = (role: string) => (role === "menage" ? "Équipe ménage" : "Propriétaire");
