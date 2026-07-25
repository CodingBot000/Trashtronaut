export type QualityLevel = "high" | "medium" | "low";

export interface QualityPreset {
  readonly level: QualityLevel;
  readonly label: string;
  readonly renderScale: number;
  readonly earthTextureSize: 1024 | 2048 | 4096;
  readonly starCount: number;
  readonly bloomEnabled: boolean;
  readonly bloomKernelSize: number;
}

export interface GameSettings {
  readonly quality: QualityLevel;
  readonly muted: boolean;
  readonly voiceEnabled: boolean;
  readonly subtitlesEnabled: boolean;
}

export const QUALITY_PRESETS: Record<QualityLevel, QualityPreset> = {
  high: {
    level: "high",
    label: "HIGH · 4K",
    renderScale: 1,
    earthTextureSize: 4096,
    starCount: 680,
    bloomEnabled: true,
    bloomKernelSize: 32,
  },
  medium: {
    level: "medium",
    label: "MEDIUM · 2K",
    renderScale: 0.8,
    earthTextureSize: 2048,
    starCount: 420,
    bloomEnabled: true,
    bloomKernelSize: 20,
  },
  low: {
    level: "low",
    label: "LOW · 1K",
    renderScale: 0.65,
    earthTextureSize: 1024,
    starCount: 220,
    bloomEnabled: false,
    bloomKernelSize: 12,
  },
};

const STORAGE_KEY = "orbit-clump.settings.v1";

export const recommendQuality = (
  devicePixelRatio: number,
  hardwareConcurrency: number,
  deviceMemoryGb?: number,
): QualityLevel => {
  if (
    hardwareConcurrency <= 4 ||
    (deviceMemoryGb !== undefined && deviceMemoryGb <= 4)
  ) {
    return "low";
  }
  if (
    devicePixelRatio >= 2.25 ||
    hardwareConcurrency <= 8 ||
    (deviceMemoryGb !== undefined && deviceMemoryGb <= 8)
  ) {
    return "medium";
  }
  return "high";
};

export const defaultSettings = (): GameSettings => {
  const navigatorWithMemory = navigator as Navigator & {
    deviceMemory?: number;
  };
  return {
    quality: recommendQuality(
      window.devicePixelRatio || 1,
      navigator.hardwareConcurrency || 4,
      navigatorWithMemory.deviceMemory,
    ),
    muted: false,
    voiceEnabled: true,
    subtitlesEnabled: true,
  };
};

export const loadSettings = (): GameSettings => {
  const fallback = defaultSettings();
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return fallback;
    const parsed = JSON.parse(stored) as Partial<GameSettings>;
    const quality =
      parsed.quality === "high" ||
      parsed.quality === "medium" ||
      parsed.quality === "low"
        ? parsed.quality
        : fallback.quality;
    return {
      quality,
      muted:
        typeof parsed.muted === "boolean" ? parsed.muted : fallback.muted,
      voiceEnabled:
        typeof parsed.voiceEnabled === "boolean"
          ? parsed.voiceEnabled
          : fallback.voiceEnabled,
      subtitlesEnabled:
        typeof parsed.subtitlesEnabled === "boolean"
          ? parsed.subtitlesEnabled
          : fallback.subtitlesEnabled,
    };
  } catch {
    return fallback;
  }
};

export const saveSettings = (settings: GameSettings): void => {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Private browsing and restrictive storage policies must not block play.
  }
};
