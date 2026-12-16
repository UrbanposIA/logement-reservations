"use client";

import { useEffect, useState, useTransition } from "react";
import { Bell, BellOff } from "lucide-react";
import { base64UrlToUint8Array, registerServiceWorker, useInstall } from "@/lib/pwa/client";
import { removePushSubscription, savePushSubscription, sendTestPush } from "@/lib/push-actions";
import { InstallHelp, type InstallText } from "@/components/pwa/InstallHelp";

const INSTALL_TEXT: InstallText = {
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
  close: "Fermer",
};

type Status = "loading" | "unsupported" | "needs-install" | "denied" | "off" | "on";

function deviceName() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "iPad";
  if (/Android/.test(ua)) return "Android";
  if (/Mac/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  return "Appareil";
}

/**
 * « Sur ce téléphone » : installer l'app et activer les alertes push de ce compte.
 * Sur iPhone, Apple n'autorise les alertes que dans l'app installée (iOS 16.4 ou plus récent).
 */
export function PhoneSetup({ vapidKey, devices, canReceive = true }: { vapidKey: string | null; devices: number; canReceive?: boolean }) {
  const install = useInstall();
  const [status, setStatus] = useState<Status>("loading");
  const [sub, setSub] = useState<PushSubscription | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!install.ready) return;
    (async () => {
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!supported) {
        setStatus(install.platform === "ios" && !install.standalone ? "needs-install" : "unsupported");
        return;
      }
      if (Notification.permission === "denied") return setStatus("denied");
      const reg = (await registerServiceWorker()) ?? (await navigator.serviceWorker.ready);
      const existing = await reg.pushManager.getSubscription();
      setSub(existing);
      setStatus(existing ? "on" : "off");
    })();
  }, [install.ready, install.platform, install.standalone]);

  const enable = () =>
    start(async () => {
      setMsg(null);
      if (!vapidKey) return setMsg({ ok: false, text: "Les alertes ne sont pas encore configurées sur le serveur." });
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setStatus(perm === "denied" ? "denied" : "off");
        return;
      }
      try {
        const reg = await navigator.serviceWorker.ready;
        const s =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToUint8Array(vapidKey) }));
        const res = await savePushSubscription(JSON.parse(JSON.stringify(s)), deviceName());
        if (!res.ok) return setMsg({ ok: false, text: res.error });
        setSub(s);
        setStatus("on");
        const test = await sendTestPush();
        setMsg(test.ok ? { ok: true, text: "Alertes activées. Une alerte d'essai vient d'être envoyée." } : { ok: false, text: test.error });
      } catch {
        setMsg({ ok: false, text: "Impossible d'activer les alertes sur cet appareil." });
      }
    });

  const disable = () =>
    start(async () => {
      setMsg(null);
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe().catch(() => {});
      }
      setSub(null);
      setStatus("off");
      setMsg({ ok: true, text: "Cet appareil ne recevra plus d'alertes." });
    });

  const test = () =>
    start(async () => {
      const r = await sendTestPush();
      setMsg(r.ok ? { ok: true, text: "Alerte d'essai envoyée." } : { ok: false, text: r.error });
    });

  return (
    <div className="space-y-4">
      {!install.standalone && <InstallHelp t={INSTALL_TEXT} />}

      {canReceive && (
        <div className="rounded-xl border border-stone-200 p-4">
          <div className="flex items-start gap-3">
            <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${status === "on" ? "bg-emerald-100 text-emerald-700" : "bg-stone-100 text-stone-500"}`}>
              {status === "on" ? <Bell className="h-5 w-5" aria-hidden /> : <BellOff className="h-5 w-5" aria-hidden />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium">Alertes sur cet appareil</p>
              <p className="mt-0.5 text-sm text-stone-600">
                {status === "loading" && "Vérification…"}
                {status === "on" && "Activées : une alerte arrive dès qu'il y a quelque chose à traiter."}
                {status === "off" && "Désactivées sur cet appareil."}
                {status === "needs-install" &&
                  "Sur iPhone, les alertes ne fonctionnent que dans l'app installée : installez-la (bouton ci-dessus), ouvrez-la depuis l'écran d'accueil, puis revenez ici. iOS 16.4 ou plus récent."}
                {status === "denied" &&
                  "Les notifications sont bloquées pour ce site. Autorisez-les dans les réglages du téléphone (Notifications), puis rechargez la page."}
                {status === "unsupported" && "Ce navigateur ne permet pas les alertes. Essayez Chrome sur Android ou l'app installée sur iPhone."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {status === "off" && (
                  <button type="button" onClick={enable} disabled={pending} className="btn-primary">
                    {pending ? "Activation…" : "Activer les alertes"}
                  </button>
                )}
                {status === "on" && (
                  <>
                    <button type="button" onClick={test} disabled={pending} className="btn-secondary">
                      Envoyer une alerte d&apos;essai
                    </button>
                    <button type="button" onClick={disable} disabled={pending} className="btn-secondary">
                      Désactiver sur cet appareil
                    </button>
                  </>
                )}
              </div>
              {msg && <p className={`mt-2 text-sm ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>{msg.text}</p>}
              {devices > 0 && (
                <p className="mt-2 text-xs text-stone-500">
                  {devices} appareil{devices > 1 ? "s" : ""} reçoi{devices > 1 ? "vent" : "t"} les alertes de ce compte.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
