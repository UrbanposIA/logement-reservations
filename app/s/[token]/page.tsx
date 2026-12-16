import { connection } from "next/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findReservationByToken } from "@/lib/access";
import { getUser } from "@/lib/auth";
import { getGuestData } from "@/lib/guest/data";
import { formatDateTime, formatDay, isFuture } from "@/lib/guest/format";
import { RichText } from "@/components/guest/RichText";
import { InventoryChecklist } from "@/components/guest/InventoryChecklist";
import { GuestMessages } from "@/components/guest/GuestMessages";
import { Gallery } from "@/components/guest/Gallery";
import { AddressCard } from "@/components/guest/AddressCard";
import { SectionIcon } from "@/lib/icons";

// Page privée : jamais indexée, rendue à chaque requête, pas de référent transmis.
export const metadata: Metadata = {
  title: "Votre séjour",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

export default async function GuestPage({ params }: PageProps<"/s/[token]">) {
  await connection();
  const { token } = await params;
  const access = await findReservationByToken(token);
  if (!access) notFound();

  const { reservation, client, open, opensAt, closesAt, days } = access;
  // Le propriétaire connecté peut toujours prévisualiser la page, même hors de la fenêtre du client.
  const preview = !open && (await getUser())?.role === "proprietaire";

  if (!open && !preview) {
    const before = isFuture(opensAt);
    return (
      <Shell>
        <div className="mx-auto max-w-md py-24 text-center">
          <h1 className="text-2xl font-semibold">Bonjour {client.firstName}</h1>
          <p className="mt-4 text-stone-600">
            {before
              ? `Votre espace de séjour ouvrira le ${formatDay(opensAt)}${daysBeforeText(days.before)}.`
              : "Votre séjour est terminé et cet espace n'est plus disponible. Merci de votre visite !"}
          </p>
        </div>
      </Shell>
    );
  }

  const { sections, images, items, checks, submission, messages, photos, gallery } = await getGuestData(reservation);

  return (
    <Shell>
      {preview && (
        <div className="-mx-4 bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
          Aperçu propriétaire : {access.state === "pas_encore"
            ? `le client n'y aura accès qu'à partir du ${formatDay(opensAt)}`
            : access.state === "annule"
              ? "la réservation est annulée, le client n'y a pas accès"
              : `l'accès du client s'est fermé le ${formatDay(new Date(closesAt.getTime() - 1))}`}
          . Rien ne peut être modifié ici.
        </div>
      )}
      <nav className="sticky top-0 z-20 -mx-4 flex h-14 items-center gap-1 overflow-x-auto border-b border-stone-200 bg-stone-50/95 px-4 text-sm backdrop-blur">
        <a href="#maison" className="rounded-full px-3 py-1.5 hover:bg-stone-200">La maison</a>
        <a href="#etat-des-lieux" className="rounded-full px-3 py-1.5 hover:bg-stone-200">
          État des lieux {submission ? "✓" : ""}
        </a>
        <a href="#contact" className="rounded-full px-3 py-1.5 hover:bg-stone-200">Contact</a>
      </nav>

      <header className="py-8">
        <p className="text-sm uppercase tracking-wide text-stone-500">Bienvenue</p>
        <h1 className="mt-1 text-3xl font-semibold">Bonjour {client.firstName} !</h1>
        <p className="mt-2 text-stone-600">
          Du {formatDay(reservation.checkIn)} au {formatDay(reservation.checkOut)}.
        </p>
      </header>

      {reservation.property?.address?.trim() && <AddressCard name={reservation.property.name} address={reservation.property.address.trim()} />}

      {gallery.length > 0 && (
        <section aria-label="Photos du logement" className="mb-10">
          <Gallery photos={gallery} />
        </section>
      )}

      <section id="maison" className="scroll-mt-16 space-y-4">
        <h2 className="text-xl font-semibold">La maison</h2>
        {sections.length === 0 && <p className="text-stone-500">Les informations arrivent bientôt.</p>}
        {sections.map((s) => (
          <details key={s.id} className="group rounded-2xl border border-stone-200 bg-white" open={sections.length <= 3}>
            <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-medium">
              <span className="flex items-center gap-3">
                {s.icon && (
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-100">
                    <SectionIcon icon={s.icon} className="text-lg" />
                  </span>
                )}
                {s.title}
              </span>
              <span className="text-stone-400 transition group-open:rotate-180">⌄</span>
            </summary>
            <div className="border-t border-stone-100 px-4 py-3 text-stone-700">
              <RichText text={s.body} images={images} />
            </div>
          </details>
        ))}
      </section>

      <section id="etat-des-lieux" className="mt-12 scroll-mt-16 space-y-4">
        <h2 className="text-xl font-semibold">État des lieux d&apos;entrée</h2>
        <p className="text-stone-600">
          Vérifiez ce qui se trouve dans la maison à votre arrivée. Signalez ce qui manque ou est abîmé, avec une photo si possible : cela vous
          protège en fin de séjour.
        </p>
        <InventoryChecklist
          target={{ kind: "entree", token }}
          photos={photos}
          items={items.map(({ id, category, name, expectedQty, photoUrl }) => ({ id, category, name, expectedQty, photoUrl }))}
          initialChecks={checks.map(({ itemId, status, qty, comment }) => ({ itemId, status, qty, comment }))}
          locked={Boolean(submission) || preview}
        />
      </section>

      <section id="contact" className="mt-12 scroll-mt-16 space-y-4 pb-16">
        <h2 className="text-xl font-semibold">Une question ?</h2>
        <GuestMessages
          token={token}
          readOnly={preview}
          messages={messages.map((m) => ({
            id: m.id,
            body: m.body,
            fromOwner: m.fromOwner,
            createdAt: formatDateTime(m.createdAt),
          }))}
        />
      </section>
    </Shell>
  );
}

function daysBeforeText(n: number) {
  if (n === 0) return ", le jour de votre arrivée";
  return n === 1 ? ", la veille de votre arrivée" : `, ${n} jours avant votre arrivée`;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <main className="mx-auto max-w-2xl px-4">{children}</main>
    </div>
  );
}
