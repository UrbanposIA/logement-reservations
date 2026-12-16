import type { NavLink } from "@/components/AppShell";

/** Menu de l'espace propriétaire. */
export function ownerLinks(unread: number, anomalies = 0): NavLink[] {
  return [
    { href: "/proprio", label: "Calendrier", icon: "calendar", exact: true },
    { href: "/proprio/reservations", label: "Réservations", icon: "list" },
    { href: "/proprio/clients", label: "Clients", icon: "users" },
    { href: "/proprio/etats-des-lieux", label: "États des lieux", icon: "clipboard", also: ["/menage"], badge: anomalies },
    { href: "/proprio/messages", label: "Messages", icon: "messages", badge: unread },
    { href: "/proprio/maison", label: "Infos maison", icon: "info" },
    { href: "/proprio/inventaire", label: "Inventaire", icon: "package" },
    { href: "/proprio/logements", label: "Logements", icon: "building" },
    { href: "/proprio/equipe", label: "Équipe", icon: "team" },
  ];
}

/** Menu des comptes ménage. */
export const cleanerLinks: NavLink[] = [{ href: "/menage", label: "États des lieux de sortie", icon: "clipboard" }];

export const roleLabel = (role: string) => (role === "menage" ? "Équipe ménage" : "Propriétaire");
