// Partagé serveur / navigateur (pas de "use client") : le script est inséré tel quel dans <head>.

export const INSTALL_EVENT = "pwa:installable";

/**
 * Garde l'invitation d'installation d'Android (beforeinstallprompt), qui peut arriver
 * avant que React ait pris la main sur la page.
 */
export const CAPTURE_INSTALL_SCRIPT = `window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__installPrompt=e;window.dispatchEvent(new Event("${INSTALL_EVENT}"))});window.addEventListener("appinstalled",function(){window.__installPrompt=null;window.dispatchEvent(new Event("${INSTALL_EVENT}"))});`;
