import {
  Scene,
  Texture,
} from "@babylonjs/core";

export class EarthTextureLoader {
  private readonly cache = new Map<string, Promise<Texture | undefined>>();

  constructor(private readonly scene: Scene) {}

  load(url: string, label: string): Promise<Texture | undefined> {
    const cached = this.cache.get(url);
    if (cached) return cached;

    const pending = new Promise<Texture | undefined>((resolve) => {
      let texture: Texture | undefined;
      texture = new Texture(
        url,
        this.scene,
        false,
        false,
        Texture.TRILINEAR_SAMPLINGMODE,
        () => resolve(texture),
        (message) => {
          texture?.dispose();
          console.warn(`${label} texture failed; fallback active: ${message}`);
          resolve(undefined);
        },
      );
    });
    this.cache.set(url, pending);
    return pending;
  }

  clear(): void {
    this.cache.clear();
  }
}
