import type { Scene } from "@babylonjs/core";
import type { AudioCue } from "../audio/AudioDirector";
import type {
  GameSettings,
  QualityLevel,
  QualityPreset,
} from "../settings/GameSettings";
import type {
  BrowserCompatibilityReport,
  RendererBackend,
} from "../platform/BrowserCompatibility";
import type { OrbitRunProgressionState } from "../gameplay/orbitHook3d";

export type ScreenName =
  | "menu"
  | "orbit"
  | "stage"
  | "orbit-3d"
  | "orbit-2d"
  | "result";

export interface ResultData {
  readonly outcome: "success" | "emergency-recovery" | "failure";
  readonly score: number;
  readonly massScore: number;
  readonly attachedCount: number;
  readonly elapsedS: number;
  readonly orbitRun?: OrbitRunProgressionState;
  readonly militaryParts?: number;
  readonly resourceBonus?: number;
}

export type Navigate = (
  name: ScreenName,
  resultData?: ResultData,
) => Promise<void>;

export interface SceneScreen {
  readonly scene: Scene;
  update(deltaS: number): void;
  shouldRenderFrame?(): boolean;
  renderText(): Record<string, unknown>;
  dispose(): void;
}

export interface ScreenServices {
  readonly uiRoot: HTMLElement;
  readonly toast: (message: string, durationMs?: number) => void;
  readonly announce: (
    message: string,
    options?: {
      readonly durationMs?: number;
      readonly cue?: AudioCue;
      readonly speak?: boolean;
    },
  ) => void;
  readonly audio: {
    readonly playCue: (cue: AudioCue) => void;
    readonly setThruster: (active: boolean) => void;
  };
  readonly settings: GameSettings;
  readonly qualityPreset: QualityPreset;
  readonly setQuality: (quality: QualityLevel) => void;
  readonly setMuted: (muted: boolean) => void;
  readonly setVoiceEnabled: (enabled: boolean) => void;
  readonly runtime: {
    readonly renderer: RendererBackend;
    readonly compatibility: BrowserCompatibilityReport;
  };
  readonly run: {
    readonly getState: () => OrbitRunProgressionState;
    readonly replaceState: (state: OrbitRunProgressionState) => void;
    readonly resetNewRun: () => OrbitRunProgressionState;
    readonly checkpointStage: () => void;
    readonly rollbackStage: () => OrbitRunProgressionState;
  };
  readonly navigate: Navigate;
}
