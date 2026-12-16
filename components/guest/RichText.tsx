import { IMAGE_LINE } from "@/lib/house-images";

// Affiche un texte simple : paragraphes séparés par une ligne vide,
// lignes "- " en liste à puces, lignes « ![légende](clé) » en image. Aucun HTML n'est interprété.
// images : clé → URL temporaire (préparée côté serveur).
export function RichText({ text, images = {} }: { text: string; images?: Record<string, string> }) {
  // Chaque image devient un bloc à part.
  const normalized = text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => (IMAGE_LINE.test(l) ? `\n${l}\n` : l))
    .join("\n");
  const blocks = normalized.split(/\n\s*\n/).filter((b) => b.trim());
  return (
    <div className="space-y-3 leading-relaxed">
      {blocks.map((block, i) => {
        const img = IMAGE_LINE.exec(block.trim());
        if (img) {
          const url = images[img[2]];
          if (!url) return null;
          return (
            <figure key={i} className="space-y-1">
              <a href={url} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={img[1] || "Image"} loading="lazy" className="max-h-96 w-full rounded-xl border border-stone-200 object-cover" />
              </a>
              {img[1] && <figcaption className="text-center text-sm text-stone-500">{img[1]}</figcaption>}
            </figure>
          );
        }
        const lines = block.split("\n");
        if (lines.every((l) => /^\s*[-•]\s+/.test(l))) {
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {lines.map((l, j) => (
                <li key={j}>{l.replace(/^\s*[-•]\s+/, "")}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i} className="whitespace-pre-line">
            {block.replace(/^\n+|\n+$/g, "")}
          </p>
        );
      })}
    </div>
  );
}
