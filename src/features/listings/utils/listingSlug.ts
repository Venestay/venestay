/**
 * Normaliza el título de una propiedad en un slug URL-safe en español.
 * Ejemplo: "Apartamento Vista al Mar — Lechería (Año 2026)" -> "apartamento-vista-al-mar-lecheria-ano-2026"
 */
export function slugifyListingTitle(title: string, fallback = 'propiedad'): string {
  const normalized = (title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 96)
    .replace(/-+$/g, '');

  return normalized || fallback;
}

/**
 * Construye la ruta pública canónica de una propiedad priorizando el slug amigable
 * y cayendo de forma segura al ID técnico si el documento aún no ha sido migrado.
 */
export function getListingPath(listing: { id: string; slug?: string }): string {
  const segment = listing.slug?.trim() ? listing.slug.trim() : listing.id;
  return `/listing/${encodeURIComponent(segment)}`;
}
