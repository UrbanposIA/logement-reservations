"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Download, Share, X } from "lucide-react";
import { useInstall } from "@/lib/pwa/client";

export type InstallText = {
  button: string;
  hint: string;
  title: string;
  iosIntro: string;
  iosSteps: string[];
  iosNotSafari: string;
  androidSteps: string[];
  /** Ordinateur sans installation possible : ouvrir le lien sur le téléphone. */
  desktop: string;
  close: string;
};

/**
 * Bouton « Installer l'app ».
 * - Android (Chrome, Edge, Samsung) : la fenêtre d'installation du téléphone s'ouvre directement.
 * - iPhone : Safari n'autorise pas l'installation par un bouton, on affiche le petit guide.
 * - Autres navigateurs Android : guide via le menu ⋮. Ordinateur : invite à ouvrir le lien sur le téléphone.
 * - Toujours visible, sauf quand la page est déjà ouverte comme app installée.
 */
export function InstallHelp({
  t,
  className = "",
  variant = "card",
}: {
  t: InstallText;
  className?: string;
  /** "icon" : petite icône seule (menu de l'espace propriétaire / ménage). */
  variant?: "card" | "icon";
}) {
  const { ready, standalone, platform, canPrompt, prompt } = useInstall();
  const [guide, setGuide] = useState(false);
  if (!ready || standalone) return null;

  const onClick = async () => {
    if (canPrompt) {
      await prompt();
      return;
    }
    setGuide(true);
  };

  return (
    <div className={className}>
      {variant === "icon" ? (
        <button
          type="button"
          onClick={onClick}
          title={t.button}
          aria-label={t.button}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-900 text-white shadow-sm transition hover:bg-stone-700"
        >
          <Download className="h-[18px] w-[18px]" aria-hidden />
        </button>
      ) : (
        <button
          type="button"
          onClick={onClick}
          className="flex w-full items-center gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-left shadow-sm transition hover:bg-stone-50"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-900 text-white">
            <Download className="h-5 w-5" aria-hidden />
          </span>
          <span>
            <span className="block font-medium">{t.button}</span>
            <span className="block text-sm text-stone-500">{t.hint}</span>
          </span>
        </button>
      )}

      {guide &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
            role="dialog"
            aria-modal="true"
            aria-label={t.title}
            onClick={() => setGuide(false)}
          >
            <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-semibold">{t.title}</h2>
                <button
                  type="button"
                  onClick={() => setGuide(false)}
                  aria-label={t.close}
                  className="-m-1 rounded-lg p-1 text-stone-500 hover:bg-stone-100"
                >
                  <X className="h-5 w-5" aria-hidden />
                </button>
              </div>
              {platform === "ios-other" ? (
                <p className="mt-3 text-stone-700">{t.iosNotSafari}</p>
              ) : platform === "ios" ? (
                <>
                  <p className="mt-3 text-stone-700">{t.iosIntro}</p>
                  <Steps
                    steps={t.iosSteps}
                    firstIcon={<Share className="inline h-4 w-4 align-[-2px] text-sky-600" aria-hidden />}
                  />
                </>
              ) : platform === "android" ? (
                <Steps steps={t.androidSteps} />
              ) : (
                <p className="mt-3 text-stone-700">{t.desktop}</p>
              )}
              <button
                type="button"
                onClick={() => setGuide(false)}
                className="mt-5 w-full rounded-xl bg-stone-900 px-4 py-2.5 font-medium text-white"
              >
                {t.close}
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

function Steps({ steps, firstIcon }: { steps: string[]; firstIcon?: React.ReactNode }) {
  return (
    <ol className="mt-3 space-y-2">
      {steps.map((s, i) => (
        <li key={i} className="flex gap-3 text-stone-700">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-stone-100 text-sm font-semibold">
            {i + 1}
          </span>
          <span>
            {s} {i === 0 && firstIcon}
          </span>
        </li>
      ))}
    </ol>
  );
}
