"use server";

// Images gérées par le propriétaire : imagettes d'inventaire, photos du logement, images des infos maison.
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { deletePhoto, photoUrl, savePhoto } from "@/lib/storage";

type Res<T = object> = ({ ok: true } & T) | { ok: false; error: string };

function fileFrom(fd: FormData): File | null {
  const f = fd.get("file");
  return f instanceof File && f.size > 0 ? f : null;
}

async function store(fd: FormData, prefix: string): Promise<Res<{ key: string; url: string }>> {
  const file = fileFrom(fd);
  if (!file) return { ok: false, error: "Aucune image reçue." };
  try {
    const key = await savePhoto(file, prefix);
    return { ok: true, key, url: await photoUrl(key) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Envoi impossible." };
  }
}

// ---- Imagette d'un élément d'inventaire ----

export async function setItemPhoto(itemId: number, fd: FormData): Promise<Res<{ url: string }>> {
  await requireOwner();
  const item = await prisma.inventoryItem.findUnique({ where: { id: itemId } });
  if (!item) return { ok: false, error: "Élément introuvable." };
  const res = await store(fd, `logements/${item.propertyId}/inventaire`);
  if (!res.ok) return res;
  await prisma.inventoryItem.update({ where: { id: itemId }, data: { photoKey: res.key } });
  if (item.photoKey) await deletePhoto(item.photoKey).catch(() => {});
  revalidatePath("/proprio/inventaire");
  return { ok: true, url: res.url };
}

export async function clearItemPhoto(itemId: number): Promise<Res> {
  await requireOwner();
  const item = await prisma.inventoryItem.findUnique({ where: { id: itemId } });
  if (!item) return { ok: false, error: "Élément introuvable." };
  await prisma.inventoryItem.update({ where: { id: itemId }, data: { photoKey: null } });
  if (item.photoKey) await deletePhoto(item.photoKey).catch(() => {});
  revalidatePath("/proprio/inventaire");
  return { ok: true };
}

// ---- Photos du logement (galerie de la page client) ----

export async function addPropertyPhoto(propertyId: number, fd: FormData): Promise<Res<{ id: number; url: string }>> {
  await requireOwner();
  if (!(await prisma.property.findUnique({ where: { id: propertyId }, select: { id: true } }))) {
    return { ok: false, error: "Logement introuvable." };
  }
  const res = await store(fd, `logements/${propertyId}/photos`);
  if (!res.ok) return res;
  const last = await prisma.propertyPhoto.findFirst({ where: { propertyId }, orderBy: { order: "desc" } });
  const p = await prisma.propertyPhoto.create({ data: { propertyId, key: res.key, order: (last?.order ?? 0) + 10 } });
  revalidatePath("/proprio/logements");
  return { ok: true, id: p.id, url: res.url };
}

export async function deletePropertyPhoto(id: number): Promise<Res> {
  await requireOwner();
  const p = await prisma.propertyPhoto.findUnique({ where: { id } });
  if (!p) return { ok: true };
  await prisma.propertyPhoto.delete({ where: { id } });
  await deletePhoto(p.key).catch(() => {});
  revalidatePath("/proprio/logements");
  return { ok: true };
}

export async function setPropertyPhotoCaption(id: number, caption: string): Promise<Res> {
  await requireOwner();
  await prisma.propertyPhoto.update({ where: { id }, data: { caption: caption.replace(/\s+/g, " ").trim().slice(0, 120) } });
  revalidatePath("/proprio/logements");
  return { ok: true };
}

export async function reorderPropertyPhotos(propertyId: number, ids: number[]): Promise<Res> {
  await requireOwner();
  await prisma.$transaction(ids.map((id, i) => prisma.propertyPhoto.updateMany({ where: { id, propertyId }, data: { order: (i + 1) * 10 } })));
  revalidatePath("/proprio/logements");
  return { ok: true };
}

// ---- Image insérée dans le texte d'une section « Infos maison » ----

export async function uploadSectionImage(propertyId: number, fd: FormData): Promise<Res<{ key: string; url: string }>> {
  await requireOwner();
  return store(fd, `maison/${propertyId}`);
}

// ---- Logo du logement (page client) ----

export async function setPropertyLogo(propertyId: number, fd: FormData): Promise<Res<{ url: string }>> {
  await requireOwner();
  const p = await prisma.property.findUnique({ where: { id: propertyId }, select: { logoKey: true } });
  if (!p) return { ok: false, error: "Logement introuvable." };
  const res = await store(fd, `logements/${propertyId}/logo`);
  if (!res.ok) return res;
  await prisma.property.update({ where: { id: propertyId }, data: { logoKey: res.key } });
  if (p.logoKey) await deletePhoto(p.logoKey).catch(() => {});
  revalidatePath("/proprio/parametres");
  return { ok: true, url: res.url };
}

export async function clearPropertyLogo(propertyId: number): Promise<Res> {
  await requireOwner();
  const p = await prisma.property.findUnique({ where: { id: propertyId }, select: { logoKey: true } });
  if (!p) return { ok: false, error: "Logement introuvable." };
  await prisma.property.update({ where: { id: propertyId }, data: { logoKey: null } });
  if (p.logoKey) await deletePhoto(p.logoKey).catch(() => {});
  revalidatePath("/proprio/parametres");
  return { ok: true };
}
