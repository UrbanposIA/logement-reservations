import Link from "next/link";

/** Onglets du planning (vue = ?vue=…), en gardant le filtre de logement. */
export default function PlanningTabs({
  base,
  active,
  query,
  tabs,
}: {
  base: string;
  active: string;
  query: string;
  tabs: { key: string; label: string }[];
}) {
  const href = (key: string) => {
    const q = [key ? `vue=${key}` : "", query].filter(Boolean).join("&");
    return q ? `${base}?${q}` : base;
  };
  return (
    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 text-sm">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={href(t.key)}
          className={`shrink-0 rounded-full px-3 py-1.5 ${t.key === active ? "bg-stone-800 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"}`}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
