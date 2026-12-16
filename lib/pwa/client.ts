"use client";

// Outils navigateur pour l'app installable (PWA) et les alertes push.

import { useEffect, useState } from "react";
import { INSTALL_EVENT as EVENT } from "@/lib/pwa/install-script";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

declare global {
  interface Window {
    __installPrompt?: InstallPromptEvent | null;
  }
}

export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return Promise.resolve(null);
  return navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => null);
}

/** Déjà ouverte comme une app (depuis l'écran d'accueil). */
export function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export type Platform = "ios" | "ios-other" | "android" | "other";

export function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios) return /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua) ? "ios-other" : "ios";
  if (/Android/.test(ua)) return "android";
  return "other";
}

export type InstallState = {
  ready: boolean;
  standalone: boolean;
  platform: Platform;
  canPrompt: boolean;
  prompt: () => Promise<boolean>;
};

/** État de l'installation, calculé après le premier rendu (rien n'est affiché côté serveur). */
export function useInstall(): InstallState {
  const [s, setS] = useState({ ready: false, standalone: false, platform: "other" as Platform, canPrompt: false });
  useEffect(() => {
    const update = () =>
      setS({ ready: true, standalone: isStandalone(), platform: detectPlatform(), canPrompt: Boolean(window.__installPrompt) });
    update();
    window.addEventListener(EVENT, update);
    return () => window.removeEventListener(EVENT, update);
  }, []);
  return {
    ...s,
    prompt: async () => {
      const p = window.__installPrompt;
      if (!p) return false;
      await p.prompt();
      const { outcome } = await p.userChoice;
      window.__installPrompt = null;
      window.dispatchEvent(new Event(EVENT));
      return outcome === "accepted";
    },
  };
}

export function base64UrlToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
