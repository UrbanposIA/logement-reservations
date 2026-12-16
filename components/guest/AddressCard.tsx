import { MapPin } from "lucide-react";

/** Adresse du logement avec liens vers les applications GPS. */
export function AddressCard({ name, address, routeLabel = "Itinéraire avec :" }: { name: string; address: string; routeLabel?: string }) {
  const q = encodeURIComponent(address);
  const links = [
    { label: "Google Maps", href: `https://www.google.com/maps/dir/?api=1&destination=${q}` },
    { label: "Waze", href: `https://waze.com/ul?q=${q}&navigate=yes` },
    { label: "Plans (Apple)", href: `https://maps.apple.com/?daddr=${q}` },
  ];
  return (
    <section aria-label="Adresse" className="mb-8 rounded-2xl border border-stone-200 bg-white p-4">
      <a href={links[0].href} target="_blank" rel="noreferrer" className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
          <MapPin className="h-5 w-5" />
        </span>
        <span>
          <span className="block text-sm text-stone-500">{name}</span>
          <span className="block font-medium underline-offset-2 hover:underline">{address}</span>
        </span>
      </a>
      <div className="mt-3 flex flex-wrap gap-2">
        <span className="self-center text-sm text-stone-500">{routeLabel}</span>
        {links.map((l) => (
          <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="rounded-full border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-100">
            {l.label}
          </a>
        ))}
      </div>
    </section>
  );
}
