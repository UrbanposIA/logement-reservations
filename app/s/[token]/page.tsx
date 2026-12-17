import { connection } from "next/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findReservationByToken } from "@/lib/access";
import { getUser } from "@/lib/auth";
import { getGuestData } from "@/lib/guest/data";
import { stayExtras } from "@/lib/guest/extras";
import { localize } from "@/lib/content-i18n";
import { formatDayIn, isFuture } from "@/lib/guest/format";
import { GUEST_TEXT, guestLang, LOCALES } from "@/lib/guest/i18n";
import { photoUrl } from "@/lib/storage";
import { Brand, GuestShell as Shell, GuestView } from "@/components/guest/GuestView";

// Page privée : jamais indexée, rendue à chaque requête, pas de référent transmis.
// Chaque séjour a son manifeste : l'app installée s'ouvre directement sur ce lien.
export async function generateMetadata({ params }: PageProps<"/s/[token]">): Promise<Metadata> {
  const { token } = await params;
  const access = await findReservationByToken(token);
  const name = access?.reservation.property.name || "Votre séjour";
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
  const lang0 = guestLang(langParam, reservation.property.guestLanguage, client.language);
  // Textes du propriétaire dans la langue de la page (français si pas de traduction).
  const property = localize(reservation.property, ["emergencyInfo", "depositAmount", "depositTerms", "accessCode"], lang0);
  const lang = lang0;
  const t = GUEST_TEXT[lang];
  const locale = LOCALES[lang];
  const day = (d: Date) => formatDayIn(d, locale);
  const brand = {
    name: property.name,
    logo: property.logoKey ? await photoUrl(property.logoKey).catch(() => null) : null,
  };
  // Le propriétaire connecté peut toujours prévisualiser la page, même hors de la fenêtre du client.
  const isOwner = (await getUser())?.role === "proprietaire";
  const preview = !open && isOwner;

  if (!open && !preview) {
    const before = isFuture(opensAt);
    return (
      <Shell lang={lang} langHref={(l) => `/s/${token}?lang=${l}`}>
        <div className="mx-auto max-w-md py-20 text-center">
          <Brand {...brand} center />
          <h1 className="mt-8 text-2xl font-semibold">{t.helloPlain(client.firstName)}</h1>
          <p className="mt-4 text-stone-600">{before ? t.opensOn(day(opensAt), days.before) : t.ended}</p>
        </div>
      </Shell>
    );
  }


  return (
    <Shell lang={lang} langHref={(l) => `/s/${token}?lang=${l}`}>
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
      <GuestView
        token={token}
        lang={lang}
        brand={brand}
        property={property}
        firstName={client.firstName}
        checkIn={reservation.checkIn}
        checkOut={reservation.checkOut}
        data={await getGuestData(reservation, lang)}
        readOnly={preview}
        extras={stayExtras({ ...reservation, property }, isOwner)}
      />
    </Shell>
  );
}
