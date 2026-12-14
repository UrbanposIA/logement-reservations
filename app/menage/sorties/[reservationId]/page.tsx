// EMPLACEMENT PROVISOIRE : remplacé par l'état des lieux de sortie (fil page client).
import Link from "next/link";
import { requireCleaner } from "@/lib/auth";

export default async function ExitPlaceholder() {
  await requireCleaner();
  return (
    <div className="card space-y-2 text-sm text-stone-600">
      <p>L&apos;état des lieux de sortie arrive bientôt ici.</p>
      <Link href="/menage" className="text-teal-700 hover:underline">← Départs</Link>
    </div>
  );
}
