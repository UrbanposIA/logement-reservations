import { connection } from "next/server";
import { getConversations } from "@/lib/guest/owner-data";
import { formatDay } from "@/lib/guest/format";
import { requirePermission } from "@/lib/settings";
import { cleanerReplyToGuest } from "@/lib/guest/cleaner-actions";
import { MessageThread } from "@/components/guest/MessageThread";
import { card } from "@/components/guest/ui";

export const metadata = { title: "Messages des clients" };

export default async function CleanerMessagesPage() {
  await connection();
  await requirePermission("messages");
  const conversations = await getConversations();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Messages des clients</h1>
        <p className="mt-1 text-sm text-stone-600">Vos réponses s&apos;affichent chez le client comme venant du propriétaire.</p>
      </div>
      {conversations.length === 0 && <p className="text-stone-500">Aucun message pour l&apos;instant.</p>}
      {conversations.map(({ reservation: r, unread }) => (
        <section key={r.id} className={card}>
          <header className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold">
              {r.client.firstName} {r.client.lastName}
              {unread > 0 && (
                <span className="ml-2 rounded-full bg-amber-500 px-2 py-0.5 text-xs text-white">
                  {unread} non lu{unread > 1 ? "s" : ""}
                </span>
              )}
            </h2>
            <span className="text-sm text-stone-600">Séjour du {formatDay(r.checkIn)}</span>
          </header>
          <MessageThread reservationId={r.id} messages={r.guestMessages} reply={cleanerReplyToGuest} canMarkRead={false} ownerLabel="Propriétaire" />
        </section>
      ))}
    </div>
  );
}
