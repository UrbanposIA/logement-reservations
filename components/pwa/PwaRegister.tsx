"use client";

import { useEffect } from "react";
import { registerServiceWorker } from "@/lib/pwa/client";

// Monté une fois dans la mise en page racine : enregistre le service worker (alertes push).
export default function PwaRegister() {
  useEffect(() => {
    registerServiceWorker();
  }, []);
  return null;
}
