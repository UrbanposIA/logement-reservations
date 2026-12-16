import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireCleaner } from "@/lib/auth";
import { getCleanerPermissions } from "@/lib/settings";
import { vapidPublicKey } from "@/lib/push";
import { PhoneSetup } from "@/components/pwa/PhoneSetup";

export const metadata = { title: "Alertes" };

// Équipe ménage qui répond aux clients : alerte à chaque nouveau message (installation : icône du menu).
export default async function CleanerPhonePage() {
  const user = await requireCleaner();
  if (user.role === "proprietaire") redirect("/proprio/parametres#telephone");
  const [perms, devices] = await Promise.all([
    getCleanerPermissions(),
    prisma.pushSubscription.count({ where: { userId: user.id } }),
  ]);
  if (!perms.includes("messages")) redirect("/menage");
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Alertes</h1>
        <p className="mt-1 text-sm text-stone-600">
          Recevez une alerte sur ce téléphone quand un client envoie un message. Sur iPhone, installez d&apos;abord
          l&apos;app (icône à côté de votre nom, en bas du menu).
        </p>
      </div>
      <div className="card">
        <PhoneSetup vapidKey={vapidPublicKey()} devices={devices} />
      </div>
    </div>
  );
}
