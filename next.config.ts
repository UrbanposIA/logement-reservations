import type { NextConfig } from "next";

// Application privée : rien n'est mis en cache côté serveur (pas de cacheComponents),
// et chaque réponse demande aux moteurs de ne pas indexer.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Photos d'état des lieux : compressées dans le navigateur avant envoi (Vercel limite une requête à 4,5 Mo).
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet, noimageindex" },
          // Les liens clients contiennent un jeton : ne jamais le transmettre en Referer.
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
    ];
  },
};

export default nextConfig;
