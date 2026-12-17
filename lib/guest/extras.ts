import { todayUTC } from "@/lib/dates";
import { accessCodeFrom, accessCodeOf, accessCodeState } from "@/lib/access-code";
import type { StayExtras } from "@/components/guest/GuestView";

type R = {
  accessCode: string;
  checkIn: Date;
  checkOut: Date;
  status: string;
  arrivalTime: string;
  guestCount: number | null;
  vehiclePlate: string;
  guestRequests: string;
  preArrivalAt: Date | null;
  adults: number;
  children: number;
  property: { accessCode: string; accessCodeDaysBefore: number };
};

/** Code d'accès et formulaire avant l'arrivée pour la page client. L'aperçu propriétaire voit toujours le code. */
export function stayExtras(r: R, ownerPreview = false): StayExtras {
  const state = ownerPreview && accessCodeOf(r) ? "visible" : accessCodeState(r);
  return {
    accessCode: state ? { state, code: accessCodeOf(r), from: accessCodeFrom(r) } : null,
    preArrival: {
      sent: Boolean(r.preArrivalAt),
      editable: todayUTC() <= r.checkIn,
      initial: {
        arrivalTime: r.arrivalTime,
        guestCount: String(r.guestCount ?? r.adults + r.children),
        vehiclePlate: r.vehiclePlate,
        guestRequests: r.guestRequests,
      },
    },
  };
}
