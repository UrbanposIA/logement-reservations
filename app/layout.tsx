import type { Metadata, Viewport } from "next";
import PwaRegister from "@/components/pwa/PwaRegister";
import { CAPTURE_INSTALL_SCRIPT } from "@/lib/pwa/install-script";
import "./globals.css";

export const metadata: Metadata = {
  title: "Réservations",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
  // App installable (écran d'accueil). La page client /s/[token] a son propre manifeste.
  manifest: "/app.webmanifest",
  applicationName: "Mon logement",
  appleWebApp: { capable: true, title: "Mon logement", statusBarStyle: "default" },
  icons: { icon: "/favicon.ico", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#fafaf9" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <head>
        <script dangerouslySetInnerHTML={{ __html: CAPTURE_INSTALL_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-stone-50 text-stone-900 antialiased">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
