import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireCleaner } from "@/lib/auth";
import { getCleanerPermissions } from "@/lib/settings";
import { vapidPublicKey } from "@/lib/push";
import { PhoneSetup } from "@/components/pwa/PhoneSetup";

export const metadata = { title: "Sur ce téléphone" };

// Équipe ménage : installer l'app et, si elle répond aux clients, recevoir les nouveaux messages.
export default async function CleanerPhonePage() {
  const user = await requireCleaner();
  if (user.role === "proprietaire") redirect("/proprio/parametres#telephone");
  const [perms, devices] = await Promise.all([
    getCleanerPermissions(),
    prisma.pushSubscription.count({ where: { userId: user.id } }),
  ]);
  const canReceive = perms.includes("messages");
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Sur ce téléphone</h1>
        <p className="mt-1 text-sm text-stone-600">
          {canReceive
            ? "Installez l'app sur l'écran d'accueil et recevez une alerte quand un client envoie un message."
            : "Installez l'app sur l'écran d'accueil pour la retrouver en un geste."}
        </p>
      </div>
      <div className="card">
        <PhoneSetup vapidKey={vapidPublicKey()} devices={devices} canReceive={canReceive} />
      </div>
    </div>
  );
}
