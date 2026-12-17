import { formatDateTimeIn, formatDayIn } from "@/lib/guest/format";
import { GUEST_LANGS, GUEST_TEXT, LANG_NAMES, LOCALES, type Lang } from "@/lib/guest/i18n";
import type { getGuestData } from "@/lib/guest/data";
import { RichText } from "@/components/guest/RichText";
import { InventoryChecklist } from "@/components/guest/InventoryChecklist";
import { GuestMessages } from "@/components/guest/GuestMessages";
import { Gallery } from "@/components/guest/Gallery";
import { AddressCard } from "@/components/guest/AddressCard";
import { SectionIcon } from "@/lib/icons";
import { InstallHelp } from "@/components/pwa/InstallHelp";
import { PreArrivalForm } from "@/components/guest/PreArrivalForm";
import { BrandMark, GuestTabs } from "@/components/guest/GuestTabs";
import { CalendarDays, Clock, KeyRound } from "lucide-react";
import type { PreArrivalInput } from "@/lib/guest/actions";

/** Ce qui dépend du séjour : code d'accès et formulaire avant l'arrivée. */
export type StayExtras = {
  accessCode: { state: "visible" | "plus_tard"; code: string; from: Date } | null;
  preArrival: { initial: PreArrivalInput; sent: boolean; editable: boolean };
};

type PropertyView = {
  address: string;
  checkInTime: string;
  checkOutTime: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  emergencyInfo: string;
  depositAmount: string;
  depositTerms: string;
};

/**
 * Contenu de la page client (séjour ouvert). Partagé par la vraie page /s/[token]
 * et l'aperçu du propriétaire /apercu/[logement] (readOnly).
 */
export function GuestView({
  token,
  lang,
  brand,
  property,
  firstName,
  checkIn,
  checkOut,
  data,
  readOnly,
  extras,
}: {
  token: string;
  lang: Lang;
  brand: { name: string; logo: string | null };
  property: PropertyView;
  firstName: string;
  checkIn: Date;
  checkOut: Date;
  data: Awaited<ReturnType<typeof getGuestData>>;
  readOnly: boolean;
  extras: StayExtras;
}) {
  const t = GUEST_TEXT[lang];
  const locale = LOCALES[lang];
  const day = (d: Date) => formatDayIn(d, locale);
  const { sections, images, items, checks, submission, messages, photos, gallery } = data;
  const contacts = [property.contactName, property.contactPhone, property.contactEmail].some(Boolean);
  const deposit = property.depositAmount || property.depositTerms;

  return (
    <GuestTabs
      name={brand.name}
      subtitle={t.title}
      logo={brand.logo}
      labels={{ infos: t.navHouse, "etat-des-lieux": t.navInventory, contact: t.navContact }}
      done={{ "etat-des-lieux": Boolean(submission) }}
      panels={{
        infos: (
          <>
          <section className="mb-10">
            <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
              <div className="bg-gradient-to-br from-teal-600 to-teal-800 px-5 py-6 text-white">
                <p className="text-xs font-medium uppercase tracking-wider text-teal-100">{t.welcome}</p>
                <h1 className="mt-1 text-3xl font-semibold">{t.hello(firstName)}</h1>
              </div>
              <div className="space-y-2.5 px-5 py-4 text-sm text-stone-700">
                <p className="flex items-start gap-3">
                  <CalendarDays className="mt-0.5 h-[18px] w-[18px] shrink-0 text-teal-700" strokeWidth={1.9} />
                  <span>{t.stay(day(checkIn), day(checkOut))}</span>
                </p>
                {(property.checkInTime || property.checkOutTime) && (
                  <p className="flex items-start gap-3">
                    <Clock className="mt-0.5 h-[18px] w-[18px] shrink-0 text-teal-700" strokeWidth={1.9} />
                    <span>
                      {[property.checkInTime && t.arrivalFrom(property.checkInTime), property.checkOutTime && t.departureBefore(property.checkOutTime)]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </p>
                )}
              </div>
            </div>
            {extras.accessCode && (
              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-4 text-teal-950">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
                  <KeyRound className="h-5 w-5" strokeWidth={2} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{t.accessCode}</p>
                  {extras.accessCode.state === "visible" ? (
                    <p className="mt-0.5 whitespace-pre-line text-lg font-semibold">{extras.accessCode.code}</p>
                  ) : (
                    <p className="mt-0.5 text-sm">{t.accessCodeLater(day(extras.accessCode.from))}</p>
                  )}
                </div>
              </div>
            )}
            <InstallHelp t={t.install} className="mt-4" />
          </section>

          {property.address.trim() && <AddressCard name={brand.name} address={property.address.trim()} routeLabel={t.route} />}

          {gallery.length > 0 && (
            <section aria-label={t.photosAria} className="mb-10">
              <Gallery photos={gallery} lang={lang} />
            </section>
          )}

          {/* Après le jour d'arrivée, le formulaire n'a plus d'utilité pour le client. */}
          {extras.preArrival.editable && <PreArrivalForm token={token} lang={lang} readOnly={readOnly} {...extras.preArrival} />}

          <section className="space-y-4">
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
          </>
        ),
        "etat-des-lieux": (
          <section className="space-y-4">
            <h2 className="text-xl font-semibold">{t.inventoryTitle}</h2>
            <p className="text-stone-600">{t.inventoryIntro}</p>
            <InventoryChecklist
              target={{ kind: "entree", token }}
              photos={photos}
              items={items.map(({ id, category, categoryLabel, name, expectedQty, photoUrl }) => ({ id, category, categoryLabel, name, expectedQty, photoUrl }))}
              initialChecks={checks.map(({ itemId, status, qty, comment }) => ({ itemId, status, qty, comment }))}
              locked={Boolean(submission)}
              preview={readOnly}
              lang={lang}
            />
          </section>
        ),
        contact: (
          <section className="space-y-4">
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
              readOnly={readOnly}
              lang={lang}
              messages={messages.map((m) => ({
                id: m.id,
                body: m.body,
                fromOwner: m.fromOwner,
                createdAt: formatDateTimeIn(m.createdAt, locale),
              }))}
            />
          </section>
        ),
      }}
    />
  );
}

export function Brand({ name, logo, center = false }: { name: string; logo: string | null; center?: boolean }) {
  return (
    <div className={`flex items-center gap-3 ${center ? "flex-col" : ""}`}>
      <BrandMark logo={logo} size="lg" />
      <span className="text-lg font-semibold text-stone-800">{name}</span>
    </div>
  );
}

export function GuestShell({ children, lang, langHref }: { children: React.ReactNode; lang: Lang; langHref: (l: Lang) => string }) {
  return (
    <div lang={lang} className="min-h-screen overflow-x-clip bg-stone-50 text-stone-900">
      <main className="mx-auto max-w-2xl px-4">
        {children}
        <footer className="flex justify-center gap-3 border-t border-stone-200 py-6 text-sm text-stone-500">
          {GUEST_LANGS.map((l) =>
            l === lang ? (
              <span key={l} className="font-medium text-stone-800">{LANG_NAMES[l]}</span>
            ) : (
              <a key={l} href={langHref(l)} className="hover:underline">{LANG_NAMES[l]}</a>
            ),
          )}
        </footer>
      </main>
    </div>
  );
}
