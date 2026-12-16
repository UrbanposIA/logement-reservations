import { connection } from "next/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findReservationByToken } from "@/lib/access";
import { getUser } from "@/lib/auth";
import { getGuestData } from "@/lib/guest/data";
import { formatDateTimeIn, formatDayIn, isFuture } from "@/lib/guest/format";
import { GUEST_LANGS, GUEST_TEXT, guestLang, LANG_NAMES, LOCALES, type Lang } from "@/lib/guest/i18n";
import { photoUrl } from "@/lib/storage";
import { RichText } from "@/components/guest/RichText";
import { InventoryChecklist } from "@/components/guest/InventoryChecklist";
import { GuestMessages } from "@/components/guest/GuestMessages";
import { Gallery } from "@/components/guest/Gallery";
import { AddressCard } from "@/components/guest/AddressCard";
import { SectionIcon } from "@/lib/icons";
import { InstallHelp } from "@/components/pwa/InstallHelp";

// Page privée : jamais indexée, rendue à chaque requête, pas de référent transmis.
// Chaque séjour a son manifeste : l'app installée s'ouvre directement sur ce lien.
export async function generateMetadata({ params }: PageProps<"/s/[token]">): Promise<Metadata> {
  const { token } = await params;
  const access = await findReservationByToken(token);
  const p = access?.reservation.property;
  const name = (p && (p.publicName || p.name)) || "Votre séjour";
  return {
    title: "Votre séjour",
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
    referrer: "no-referrer",
    manifest: access ? `/s/${token}/manifest.webmanifest` : null,
    applicationName: name,
    appleWebApp: { capable: true, title: name, statusBarStyle: "default" },
  };
}

export default async function GuestPage({ params, searchParams }: PageProps<"/s/[token]">) {
  await connection();
  const { token } = await params;
  const { lang: langParam } = await searchParams;
  const access = await findReservationByToken(token);
  if (!access) notFound();

  const { reservation, client, open, opensAt, closesAt, days } = access;
  const property = reservation.property;
  const lang = guestLang(langParam, property.guestLanguage, client.language);
  const t = GUEST_TEXT[lang];
  const locale = LOCALES[lang];
  const day = (d: Date) => formatDayIn(d, locale);
  const brand = {
    name: property.publicName || property.name,
    logo: property.logoKey ? await photoUrl(property.logoKey).catch(() => null) : null,
  };
  // Le propriétaire connecté peut toujours prévisualiser la page, même hors de la fenêtre du client.
  const preview = !open && (await getUser())?.role === "proprietaire";

  if (!open && !preview) {
    const before = isFuture(opensAt);
    return (
      <Shell lang={lang} token={token}>
        <div className="mx-auto max-w-md py-20 text-center">
          <Brand {...brand} center />
          <h1 className="mt-8 text-2xl font-semibold">{t.helloPlain(client.firstName)}</h1>
          <p className="mt-4 text-stone-600">{before ? t.opensOn(day(opensAt), days.before) : t.ended}</p>
        </div>
      </Shell>
    );
  }

  const { sections, images, items, checks, submission, messages, photos, gallery } = await getGuestData(reservation);
  const contacts = [property.contactName, property.contactPhone, property.contactEmail].some(Boolean);
  const deposit = property.depositAmount || property.depositTerms;

  return (
    <Shell lang={lang} token={token}>
      {preview && (
        <div className="-mx-4 bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
          Aperçu propriétaire :{" "}
          {access.state === "pas_encore"
            ? `le client n'y aura accès qu'à partir du ${formatDayIn(opensAt, "fr-BE")}`
            : access.state === "annule"
              ? "la réservation est annulée, le client n'y a pas accès"
              : `l'accès du client s'est fermé le ${formatDayIn(new Date(closesAt.getTime() - 1), "fr-BE")}`}
          . Rien ne peut être modifié ici.
        </div>
      )}
      <nav className="sticky top-0 z-20 -mx-4 flex h-14 items-center gap-1 overflow-x-auto border-b border-stone-200 bg-stone-50/95 px-4 text-sm backdrop-blur">
        <a href="#maison" className="rounded-full px-3 py-1.5 hover:bg-stone-200">{t.navHouse}</a>
        <a href="#etat-des-lieux" className="rounded-full px-3 py-1.5 hover:bg-stone-200">
          {t.navInventory} {submission ? "✓" : ""}
        </a>
        <a href="#contact" className="rounded-full px-3 py-1.5 hover:bg-stone-200">{t.navContact}</a>
      </nav>

      <header className="py-8">
        <Brand {...brand} />
        <p className="mt-6 text-sm uppercase tracking-wide text-stone-500">{t.welcome}</p>
        <h1 className="mt-1 text-3xl font-semibold">{t.hello(client.firstName)}</h1>
        <p className="mt-2 text-stone-600">{t.stay(day(reservation.checkIn), day(reservation.checkOut))}</p>
        {(property.checkInTime || property.checkOutTime) && (
          <p className="mt-1 text-stone-600">
            {[property.checkInTime && t.arrivalFrom(property.checkInTime), property.checkOutTime && t.departureBefore(property.checkOutTime)]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        {!preview && <InstallHelp t={t.install} className="mt-6" />}
      </header>

      {property.address.trim() && <AddressCard name={brand.name} address={property.address.trim()} routeLabel={t.route} />}

      {gallery.length > 0 && (
        <section aria-label={t.photosAria} className="mb-10">
          <Gallery photos={gallery} lang={lang} />
        </section>
      )}

      <section id="maison" className="scroll-mt-16 space-y-4">
        <h2 className="text-xl font-semibold">{t.house}</h2>
        {sections.length === 0 && !deposit && <p className="text-stone-500">{t.houseEmpty}</p>}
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
        {deposit && (
          <details className="group rounded-2xl border border-stone-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-medium">
              <span className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-100 text-lg">🔒</span>
                {t.deposit}
              </span>
              <span className="text-stone-400 transition group-open:rotate-180">⌄</span>
            </summary>
            <div className="space-y-2 border-t border-stone-100 px-4 py-3 text-stone-700">
              {property.depositAmount && (
                <p>
                  <span className="text-stone-500">{t.depositAmount} : </span>
                  <span className="font-medium">{property.depositAmount}</span>
                </p>
              )}
              {property.depositTerms && <RichText text={property.depositTerms} />}
            </div>
          </details>
        )}
      </section>

      <section id="etat-des-lieux" className="mt-12 scroll-mt-16 space-y-4">
        <h2 className="text-xl font-semibold">{t.inventoryTitle}</h2>
        <p className="text-stone-600">{t.inventoryIntro}</p>
        <InventoryChecklist
          target={{ kind: "entree", token }}
          photos={photos}
          items={items.map(({ id, category, name, expectedQty, photoUrl }) => ({ id, category, name, expectedQty, photoUrl }))}
          initialChecks={checks.map(({ itemId, status, qty, comment }) => ({ itemId, status, qty, comment }))}
          locked={Boolean(submission)}
          preview={preview}
          lang={lang}
        />
      </section>

      <section id="contact" className="mt-12 scroll-mt-16 space-y-4 pb-16">
        <h2 className="text-xl font-semibold">{t.contactTitle}</h2>
        {(contacts || property.emergencyInfo) && (
          <div className="grid gap-3 sm:grid-cols-2">
            {contacts && (
              <div className="rounded-2xl border border-stone-200 bg-white p-4 text-sm">
                <h3 className="mb-1 font-medium">{t.contactPeople}</h3>
                {property.contactName && <p>{property.contactName}</p>}
                {property.contactPhone && (
                  <p>
                    <a href={`tel:${property.contactPhone.replace(/[^\d+]/g, "")}`} className="text-teal-700 underline">
                      {property.contactPhone}
                    </a>
                  </p>
                )}
                {property.contactEmail && (
                  <p>
                    <a href={`mailto:${property.contactEmail}`} className="text-teal-700 underline">{property.contactEmail}</a>
                  </p>
                )}
              </div>
            )}
            {property.emergencyInfo && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-950">
                <h3 className="mb-1 font-medium">{t.emergency}</h3>
                <RichText text={property.emergencyInfo} />
              </div>
            )}
          </div>
        )}
        <GuestMessages
          token={token}
          readOnly={preview}
          lang={lang}
          messages={messages.map((m) => ({
            id: m.id,
            body: m.body,
            fromOwner: m.fromOwner,
            createdAt: formatDateTimeIn(m.createdAt, locale),
          }))}
        />
      </section>
    </Shell>
  );
}

function Brand({ name, logo, center = false }: { name: string; logo: string | null; center?: boolean }) {
  return (
    <div className={`flex items-center gap-3 ${center ? "justify-center" : ""}`}>
      {logo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className="h-12 w-12 rounded-xl border border-stone-200 bg-white object-contain" />
      )}
      <span className="text-lg font-semibold text-stone-800">{name}</span>
    </div>
  );
}

function Shell({ children, lang, token }: { children: React.ReactNode; lang: Lang; token: string }) {
  return (
    <div lang={lang} className="min-h-screen bg-stone-50 text-stone-900">
      <main className="mx-auto max-w-2xl px-4">
        {children}
        <footer className="flex justify-center gap-3 border-t border-stone-200 py-6 text-sm text-stone-500">
          {GUEST_LANGS.map((l) =>
            l === lang ? (
              <span key={l} className="font-medium text-stone-800">{LANG_NAMES[l]}</span>
            ) : (
              <a key={l} href={`/s/${token}?lang=${l}`} className="hover:underline">{LANG_NAMES[l]}</a>
            ),
          )}
        </footer>
      </main>
    </div>
  );
}
