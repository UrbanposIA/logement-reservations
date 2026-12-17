import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { addDays, todayUTC } from "@/lib/dates";
import { getGuestData } from "@/lib/guest/data";
import { stayExtras } from "@/lib/guest/extras";
import { guestLang } from "@/lib/guest/i18n";
import { photoUrl } from "@/lib/storage";
import { GuestShell, GuestView } from "@/components/guest/GuestView";

export const metadata: Metadata = {
  title: "Aperçu client",
  robots: { index: false, follow: false, nocache: true },
};

// Aperçu de la page client d'un logement, avec un séjour fictif, pour voir l'effet des
// modifications (infos maison, inventaire, photos, paramètres) sans réservation.
export default async function GuestPreviewPage({ params, searchParams }: PageProps<"/apercu/[logement]">) {
  await connection();
  await requireOwner();
  const id = Number((await params).logement);
  const property = Number.isInteger(id) ? await prisma.property.findUnique({ where: { id } }) : null;
  if (!property) notFound();
  const { lang: langParam } = await searchParams;
  const lang = guestLang(langParam, property.guestLanguage, "");
  const today = todayUTC();
  const logo = property.logoKey ? await photoUrl(property.logoKey).catch(() => null) : null;

  return (
    <GuestShell lang={lang} langHref={(l) => `/apercu/${property.id}?lang=${l}`}>
      <div className="-mx-4 flex flex-wrap items-center justify-between gap-2 bg-amber-100 px-4 py-2 text-sm text-amber-900">
        <span>Aperçu propriétaire : séjour fictif, rien ne peut être modifié ni enregistré.</span>
        <Link href={`/proprio/parametres?logement=${property.id}`} className="font-medium underline">
          ← Retour aux paramètres
        </Link>
      </div>
      <GuestView
        token="apercu"
        lang={lang}
        brand={{ name: property.name, logo }}
        property={property}
        firstName="Camille"
        checkIn={today}
        checkOut={addDays(today, 7)}
        data={await getGuestData({ id: 0, propertyId: property.id })}
        readOnly
        extras={stayExtras({
          accessCode: "",
          checkIn: today,
          checkOut: addDays(today, 7),
          status: "confirmee",
          arrivalTime: "",
          guestCount: null,
          vehiclePlate: "",
          guestRequests: "",
          preArrivalAt: null,
          adults: 2,
          children: 0,
          property,
        }, true)}
      />
    </GuestShell>
  );
}
