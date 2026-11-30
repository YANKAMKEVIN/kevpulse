/** Chargement des illustrations (WebP), avec repli silencieux si une image manque. */
export const IMAGE_IDS = [
  'key_art', 'carte', 'fin',
  'kaia_garde', 'kaia_frappe', 'kaia_parade', 'kaia_touchee', 'kaia_victoire',
  'boss_mannequin', 'boss_bourdon', 'boss_pizzicato', 'boss_vortex', 'boss_metronome',
  'portrait_kaia', 'portrait_mama', 'portrait_bourdon', 'portrait_pizzicato', 'portrait_vortex', 'portrait_metronome',
  'fond_boutique', 'fond_docks', 'fond_opera', 'fond_club', 'fond_tour',
] as const;
export type ImageId = (typeof IMAGE_IDS)[number];

export const imageUrl = (id: string): string => `assets/img/${id}.webp`;

export class Assets {
  private readonly images = new Map<string, HTMLImageElement>();
  private readonly scaled = new Map<string, HTMLCanvasElement>();

  /** Nombre d'illustrations décodées (vérifié dans l'appli iOS : WebKit doit toutes les lire). */
  get count(): number {
    return this.images.size;
  }

  async loadAll(ids: readonly string[], onProgress?: (k: number) => void): Promise<void> {
    let done = 0;
    await Promise.all(
      ids.map(async (id) => {
        const img = new Image();
        img.src = imageUrl(id);
        try {
          await img.decode();
          this.images.set(id, img);
        } catch {
          console.warn(`Image manquante : ${id}`);
        }
        onProgress?.(++done / ids.length);
      }),
    );
  }

  get(id: string): HTMLImageElement | null {
    return this.images.get(id) ?? null;
  }

  /** Version pré-réduite d'une image (dessin rapide sur mobile). */
  scaledTo(id: string, height: number): HTMLCanvasElement | null {
    const key = `${id}@${Math.round(height)}`;
    const cached = this.scaled.get(key);
    if (cached) return cached;
    const img = this.get(id);
    if (!img) return null;
    const h = Math.min(img.naturalHeight, Math.round(height));
    const w = Math.round((img.naturalWidth * h) / img.naturalHeight);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) return null;
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, w, h);
    this.scaled.set(key, c);
    return c;
  }
}
