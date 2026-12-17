import { connection } from "next/server";
import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { getConversations } from "@/lib/guest/owner-data";
import { formatDay } from "@/lib/guest/format";
import { MessageThread } from "@/components/guest/MessageThread";
import { card } from "@/components/guest/ui";
import { prisma } from "@/lib/db";


export default async function MessagesPage() {
  await connection();
  await requireOwner();
  const [conversations, propertyCount] = await Promise.all([getConversations(), prisma.property.count()]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Messages des clients</h1>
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
            <Link href={`/proprio/reservations/${r.id}`} className="text-sm text-stone-600 underline">
              {propertyCount > 1 && <>{r.property.name} · </>}Séjour du {formatDay(r.checkIn)}
            </Link>
          </header>
          <MessageThread reservationId={r.id} messages={r.guestMessages} />
        </section>
      ))}
    </div>
  );
}
