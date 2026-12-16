import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { getAppSettings } from "@/lib/settings";

/**
 * Ce qui attend le propriétaire, selon les notifications choisies dans Paramètres :
 * messages clients non lus, anomalies ouvertes, états des lieux de sortie à clôturer.
 * Une notification désactivée compte pour 0 (pas de badge, pas de ligne « À traiter »).
 */
export const getOwnerAlerts = cache(async () => {
  const s = await getAppSettings();
  const [messages, anomalies, exitsToClose] = await Promise.all([
    s.notifyMessages ? prisma.guestMessage.count({ where: { fromOwner: false, readAt: null } }) : 0,
    s.notifyAnomalies ? prisma.anomaly.count({ where: { status: "ouverte" } }) : 0,
    s.notifyExitToClose ? prisma.exitSubmission.count({ where: { closedAt: null } }) : 0,
  ]);
  return { messages, anomalies, exitsToClose, total: messages + anomalies + exitsToClose };
});
