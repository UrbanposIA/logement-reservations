// Métiers des sociétés externes (planning Ménage et interventions). Sans dépendance serveur.

export const TRADES = [
  { key: "piscine", label: "Piscine", emoji: "🏊" },
  { key: "jardin", label: "Jardin", emoji: "🌿" },
  { key: "electricite", label: "Électricité", emoji: "⚡" },
  { key: "plomberie", label: "Plomberie", emoji: "🚰" },
  { key: "chauffage", label: "Chauffage / clim", emoji: "🌡️" },
  { key: "nuisibles", label: "Nuisibles", emoji: "🐜" },
  { key: "entretien", label: "Entretien / bricolage", emoji: "🔧" },
  { key: "autre", label: "Autre", emoji: "📋" },
] as const;

export const tradeOf = (key: string) => TRADES.find((t) => t.key === key) ?? TRADES[TRADES.length - 1];
