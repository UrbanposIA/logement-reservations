// Textes de l'installation pour l'espace propriétaire et ménage (icône en bas du menu).

import type { InstallText } from "@/components/pwa/InstallHelp";

export const APP_INSTALL_TEXT: InstallText = {
  button: "Installer l'app sur ce téléphone",
  hint: "Une icône sur l'écran d'accueil, qui s'ouvre comme une vraie app.",
  title: "Ajouter à l'écran d'accueil",
  iosIntro: "Sur iPhone, l'installation se fait depuis Safari :",
  iosSteps: [
    "Touchez le bouton Partager (le carré avec une flèche vers le haut ; sur les iPhone récents, il est dans le menu « … »).",
    "Choisissez « Sur l'écran d'accueil ».",
    "Touchez « Ajouter », puis ouvrez l'app depuis l'icône pour activer les alertes.",
  ],
  iosNotSafari: "Ouvrez d'abord ce site dans Safari : sur iPhone, l'installation n'est possible que depuis Safari.",
  androidSteps: ["Ouvrez le menu du navigateur (⋮ en haut à droite).", "Choisissez « Installer l'application » ou « Ajouter à l'écran d'accueil »."],
  desktop: "Ouvrez ce site sur votre téléphone (Safari sur iPhone, Chrome sur Android), connectez-vous, puis touchez cette icône en bas du menu.",
  close: "Fermer",
};
