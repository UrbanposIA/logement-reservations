import { replyToGuest, markGuestMessagesRead } from "@/lib/guest/owner-actions";
import { formatDateTime } from "@/lib/guest/format";
import { btn, btnGhost, input } from "@/components/guest/ui";

type Msg = { id: number; body: string; fromOwner: boolean; createdAt: Date; readAt: Date | null };

/** Fil de discussion avec un client, vu par le propriétaire, avec formulaire de réponse. */
export function MessageThread({
  reservationId,
  messages,
  reply = replyToGuest,
  canMarkRead = true,
  ownerLabel = "Vous",
}: {
  reservationId: number;
  messages: Msg[];
  /** Action de réponse (par défaut celle du propriétaire). */
  reply?: (fd: FormData) => Promise<void>;
  canMarkRead?: boolean;
  ownerLabel?: string;
}) {
  const unread = canMarkRead && messages.some((m) => !m.fromOwner && !m.readAt);
  return (
    <div className="space-y-3">
      {messages.length === 0 && <p className="text-sm text-stone-500">Aucun message pour ce séjour.</p>}
      <ul className="space-y-2">
        {messages.map((m) => (
          <li key={m.id} className={`flex ${m.fromOwner ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${
                m.fromOwner ? "bg-stone-900 text-white" : "border border-stone-200 bg-stone-50"
              } ${!m.fromOwner && !m.readAt ? "ring-2 ring-amber-400" : ""}`}
            >
              <p className="whitespace-pre-line">{m.body}</p>
              <p className={`mt-1 text-[11px] ${m.fromOwner ? "text-stone-300" : "text-stone-500"}`}>
                {m.fromOwner ? ownerLabel : "Client"} · {formatDateTime(m.createdAt)}
                {m.fromOwner && m.readAt ? " · lu" : ""}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <form action={reply} className="space-y-2">
        <input type="hidden" name="reservationId" value={reservationId} />
        <textarea name="body" rows={2} required placeholder="Votre réponse" className={input} />
        <div className="flex justify-end gap-2">
          {unread && (
            <button formAction={markGuestMessagesRead} formNoValidate className={btnGhost}>
              Marquer comme lu
            </button>
          )}
          <button className={btn}>Répondre</button>
        </div>
      </form>
    </div>
  );
}
