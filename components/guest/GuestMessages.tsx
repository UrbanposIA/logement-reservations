"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { markOwnerRepliesRead, sendGuestMessage } from "@/lib/guest/actions";
import { GUEST_TEXT, type Lang } from "@/lib/guest/i18n";

type Msg = { id: number; body: string; fromOwner: boolean; createdAt: string };

export function GuestMessages({
  token,
  messages,
  readOnly = false,
  lang = "fr",
}: {
  token: string;
  messages: Msg[];
  readOnly?: boolean;
  lang?: Lang;
}) {
  const t = GUEST_TEXT[lang];
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  const hasUnreadReply = messages.some((m) => m.fromOwner);
  useEffect(() => {
    if (hasUnreadReply && !readOnly) markOwnerRepliesRead(token);
  }, [hasUnreadReply, token, readOnly]);

  return (
    <div className="space-y-4">
      {messages.length > 0 && (
        <ul className="space-y-2">
          {messages.map((m) => (
            <li key={m.id} className={`flex ${m.fromOwner ? "justify-start" : "justify-end"}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${
                  m.fromOwner ? "bg-white border border-stone-200" : "bg-stone-900 text-white"
                }`}
              >
                <p className="whitespace-pre-line">{m.body}</p>
                <p className={`mt-1 text-[11px] ${m.fromOwner ? "text-stone-500" : "text-stone-300"}`}>
                  {m.fromOwner ? `${t.owner} · ` : `${t.you} · `}
                  {m.createdAt}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {readOnly ? (
        <p className="text-sm text-stone-500">{t.previewNoMessage}</p>
      ) : (
      <form
        ref={formRef}
        className="space-y-2"
        action={(fd) => {
          setSent(false);
          startTransition(async () => {
            const res = await sendGuestMessage(token, String(fd.get("body") ?? ""));
            if (res.ok) {
              formRef.current?.reset();
              setError(null);
              setSent(true);
            } else setError(res.error);
          });
        }}
      >
        <textarea
          name="body"
          required
          rows={3}
          maxLength={2000}
          placeholder={t.messagePlaceholder}
          className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2"
        />
        {error && <p className="text-sm text-rose-700">{error}</p>}
        {sent && <p className="text-sm text-emerald-700">{t.messageSent}</p>}
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-stone-900 px-5 py-2 text-white disabled:opacity-40"
        >
          {pending ? t.sending : t.send}
        </button>
      </form>
      )}
    </div>
  );
}
