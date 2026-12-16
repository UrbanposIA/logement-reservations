// Réduit une photo dans le navigateur avant envoi : JPEG, 1600 px max, qualité 0,8.
// Vercel refuse les requêtes de plus de 4,5 Mo ; une photo de téléphone dépasse souvent ça.
// Si le navigateur ne sait pas lire l'image (HEIC hors Safari), on envoie l'original.

const MAX_SIDE = 1600;

export async function compressImage(file: File, maxSide = MAX_SIDE): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.8));
    if (blob && blob.size < file.size) return blob;
  } catch {
    // format non lisible ici : on garde l'original
  }
  return file;
}
