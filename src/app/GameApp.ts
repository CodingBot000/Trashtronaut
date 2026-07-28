import {
  AbstractEngine,
  Engine,
  WebGPUEngine,
} from "@babylonjs/core";
import { AudioDirector, type AudioCue } from "../audio/AudioDirector";
import { configureKtx2Support } from "../celestial/Ktx2Support";
import {
  createCompatibilityReport,
  type BrowserCompatibilityReport,
  type RendererBackend,
} from "../platform/BrowserCompatibility";
import {
  loadSettings,
  QUALITY_PRESETS,
  saveSettings,
  type GameSettings,
  type QualityLevel,
} from "../settings/GameSettings";
import type {
  ResultData,
  SceneScreen,
  ScreenName,
  ScreenServices,
} from "./SceneScreen";
import {
  createOrbitRunProgressionState,
  type OrbitRunProgressionState,
} from "../gameplay/orbitHook3d";

declare global {
  interface Window {
    render_game_to_text: () => string;
    advanceTime: (milliseconds: number) => void;
  }
}

export class GameApp {
  private activeScreen: SceneScreen | null = null;
  private routeVersion = 0;
  private lastFrameAt = performance.now();
  private externalStepUntil = 0;
  private toastTimer: number | undefined;
  private commsTimer: number | undefined;
  private settings: GameSettings;
  private readonly audioDirector: AudioDirector;
  private readonly compatibility: BrowserCompatibilityReport;
  private suspended = false;
  private runProgression: OrbitRunProgressionState =
    createOrbitRunProgressionState();
  private stageCheckpoint: OrbitRunProgressionState =
    this.runProgression;

  private constructor(
    private readonly engine: AbstractEngine,
    private readonly renderer: RendererBackend,
    private readonly canvas: HTMLCanvasElement,
    private readonly uiRoot: HTMLElement,
    private readonly toastRoot: HTMLElement,
    settings: GameSettings,
  ) {
    this.settings = settings;
    this.audioDirector = new AudioDirector(settings);
    this.compatibility = createCompatibilityReport(engine, renderer);
  }

  static async create(
    canvas: HTMLCanvasElement,
    uiRoot: HTMLElement,
    toastRoot: HTMLElement,
  ): Promise<GameApp> {
    configureKtx2Support();
    const settings = loadSettings();
    const forceWebGl = new URLSearchParams(window.location.search).has(
      "forceWebgl",
    );
    let engine: AbstractEngine | null = null;
    let renderer: RendererBackend = "webgl2";

    if (!forceWebGl && (await WebGPUEngine.IsSupportedAsync)) {
      try {
        const webGpu = new WebGPUEngine(canvas, {
          antialias: true,
          adaptToDeviceRatio: false,
        });
        await webGpu.initAsync();
        engine = webGpu;
        renderer = "webgpu";
      } catch (error) {
        console.warn("WebGPU initialization failed; using WebGL2.", error);
      }
    }

    if (!engine) {
      const webGl = new Engine(canvas, true, {
        antialias: true,
        preserveDrawingBuffer: true,
        stencil: true,
        adaptToDeviceRatio: false,
        disableWebGL2Support: false,
      });
      if (webGl.webGLVersion < 2) {
        webGl.dispose();
        throw new Error(
          "WebGL2를 사용할 수 없습니다. 최신 Chrome, Edge 또는 Safari가 필요합니다.",
        );
      }
      engine = webGl;
    }

    return new GameApp(
      engine,
      renderer,
      canvas,
      uiRoot,
      toastRoot,
      settings,
    );
  }

  async start(): Promise<void> {
    window.addEventListener("resize", this.handleResize);
    window.addEventListener("keydown", this.handleGlobalKeyDown);
    window.addEventListener("keydown", this.handleFirstInteraction, {
      once: true,
    });
    window.addEventListener("pointerdown", this.handleFirstInteraction, {
      once: true,
    });
    window.addEventListener("blur", this.handleWindowBlur);
    document.addEventListener("visibilitychange", this.handleVisibilityChange);
    document.addEventListener("fullscreenchange", this.handleResize);

    window.render_game_to_text = () => {
      const screenState = this.activeScreen?.renderText() ?? {
        mode: "loading",
        coordinateSystem:
          "Babylon left-handed render space; +Y up, +Z forward",
      };
      return JSON.stringify({
        ...screenState,
        runtime: {
          renderer: this.renderer,
          quality: this.settings.quality,
          suspended: this.suspended,
          compatibility: this.compatibility,
          audio: this.audioDirector.debugState(),
        },
      });
    };
    window.advanceTime = (milliseconds: number) => {
      this.advanceTime(milliseconds);
    };

    const requestedScene = new URLSearchParams(window.location.search).get(
      "scene",
    );
    const initialScreen: ScreenName =
      requestedScene === "stage"
        ? "orbit-3d"
        : requestedScene === "orbit" ||
            requestedScene === "orbit-3d" ||
            requestedScene === "orbit-2d"
          ? requestedScene
          : "menu";
    await this.navigate(initialScreen);
    // Let scene setup finish before applying a lower-resolution preset.
    this.applyQuality();
    this.engine.runRenderLoop(() => {
      if (
        !this.activeScreen ||
        this.suspended ||
        performance.now() < this.externalStepUntil
      ) {
        return;
      }
      const now = performance.now();
      const deltaS = Math.min(0.05, Math.max(0, (now - this.lastFrameAt) / 1000));
      this.lastFrameAt = now;
      const screen = this.activeScreen;
      screen.update(deltaS);
      if (
        this.activeScreen === screen &&
        (screen.shouldRenderFrame?.() ?? true)
      ) {
        screen.scene.render();
      }
    });
  }

  private readonly navigate = async (
    name: ScreenName,
    resultData?: ResultData,
  ): Promise<void> => {
    const version = ++this.routeVersion;
    const previous = this.activeScreen;
    this.activeScreen = null;
    this.audioDirector.setThruster(false);
    previous?.dispose();
    this.uiRoot.replaceChildren();
    this.showLoading(name);

    const services: ScreenServices = {
      uiRoot: this.uiRoot,
      toast: this.showToast,
      announce: this.showComms,
      audio: {
        playCue: (cue) => this.audioDirector.playCue(cue),
        setThruster: (active) => this.audioDirector.setThruster(active),
      },
      settings: this.settings,
      qualityPreset: QUALITY_PRESETS[this.settings.quality],
      setQuality: this.setQuality,
      setMuted: this.setMuted,
      setVoiceEnabled: this.setVoiceEnabled,
      runtime: {
        renderer: this.renderer,
        compatibility: this.compatibility,
      },
      run: {
        getState: () => this.runProgression,
        replaceState: (state) => {
          this.runProgression = state;
        },
        resetNewRun: () => {
          this.runProgression = createOrbitRunProgressionState();
          this.stageCheckpoint = this.runProgression;
          return this.runProgression;
        },
        checkpointStage: () => {
          this.stageCheckpoint = this.runProgression;
        },
        rollbackStage: () => {
          this.runProgression = this.stageCheckpoint;
          return this.runProgression;
        },
      },
      navigate: this.navigate,
    };

    let next: SceneScreen;
    switch (name) {
      case "menu": {
        const { MainMenuScene } = await import("../scenes/MainMenuScene");
        next = await MainMenuScene.create(this.engine, this.canvas, services);
        break;
      }
      case "orbit": {
        const { OrbitalValidationScene } = await import(
          "../scenes/OrbitalValidationScene"
        );
        next = await OrbitalValidationScene.create(
          this.engine,
          this.canvas,
          services,
        );
        break;
      }
      case "stage":
      case "orbit-3d": {
        const { OrbitHook3DScene } = await import(
          "../scenes/OrbitHook3DScene"
        );
        next = await OrbitHook3DScene.create(
          this.engine,
          this.canvas,
          services,
        );
        break;
      }
      case "orbit-2d": {
        const { OrbitHookScene } = await import("../scenes/OrbitHookScene");
        next = await OrbitHookScene.create(this.engine, this.canvas, services);
        break;
      }
      case "result": {
        const { ResultScene } = await import("../scenes/ResultScene");
        next = await ResultScene.create(
          this.engine,
          this.canvas,
          services,
          resultData ?? {
            outcome: "failure",
            score: 0,
            massScore: 0,
            attachedCount: 0,
            elapsedS: 0,
          },
        );
        break;
      }
    }

    if (version !== this.routeVersion) {
      next.dispose();
      return;
    }
    this.uiRoot.querySelector("[data-loading]")?.remove();
    this.activeScreen = next;
    this.lastFrameAt = performance.now();
    next.scene.render();
  };

  private showLoading(name: ScreenName): void {
    const loading = document.createElement("div");
    loading.dataset.loading = "true";
    loading.className = "screen-overlay pause-layer";
    loading.innerHTML = `<div class="modal"><p class="eyebrow">MUNCH-01 BOOT</p><h1>궤도 계산 중</h1><p>${name.toUpperCase()} 시뮬레이션과 지구 텍스처를 초기화하고 있습니다.</p></div>`;
    this.uiRoot.append(loading);
  }

  private readonly showToast = (
    message: string,
    durationMs = 2200,
  ): void => {
    window.clearTimeout(this.toastTimer);
    this.toastRoot.innerHTML = `<div class="toast" role="status">${message}</div>`;
    this.toastTimer = window.setTimeout(() => {
      this.toastRoot.replaceChildren();
    }, durationMs);
  };

  private readonly showComms = (
    message: string,
    options: {
      readonly durationMs?: number;
      readonly cue?: AudioCue;
      readonly speak?: boolean;
    } = {},
  ): void => {
    const durationMs = options.durationMs ?? 4200;
    window.clearTimeout(this.commsTimer);
    if (this.settings.subtitlesEnabled) {
      this.toastRoot.innerHTML = `
        <div class="comms-caption" role="status" aria-live="polite">
          <span>HAB-01 CONTROL</span>
          <p>${message}</p>
        </div>
      `;
      this.commsTimer = window.setTimeout(() => {
        this.toastRoot.replaceChildren();
      }, durationMs);
    }
    this.audioDirector.playCue(options.cue ?? "comms");
    if (options.speak !== false) this.audioDirector.speak(message);
  };

  private readonly setQuality = (quality: QualityLevel): void => {
    this.settings = { ...this.settings, quality };
    saveSettings(this.settings);
    this.applyQuality();
  };

  private readonly setMuted = (muted: boolean): void => {
    this.settings = { ...this.settings, muted };
    saveSettings(this.settings);
    this.audioDirector.updateSettings(this.settings);
  };

  private readonly setVoiceEnabled = (voiceEnabled: boolean): void => {
    this.settings = { ...this.settings, voiceEnabled };
    saveSettings(this.settings);
    this.audioDirector.updateSettings(this.settings);
  };

  private applyQuality(): void {
    const preset = QUALITY_PRESETS[this.settings.quality];
    const targetScale = 1 / preset.renderScale;
    if (Math.abs(this.engine.getHardwareScalingLevel() - targetScale) > 0.001) {
      this.engine.setHardwareScalingLevel(targetScale);
    }
  }

  private advanceTime(milliseconds: number): void {
    if (
      !this.activeScreen ||
      this.suspended ||
      !Number.isFinite(milliseconds)
    ) {
      return;
    }
    this.externalStepUntil = performance.now() + 80;
    const stepS = 1 / 60;
    const steps = Math.max(
      1,
      Math.min(3600, Math.round(milliseconds / 1000 / stepS)),
    );
    const screen = this.activeScreen;
    for (let index = 0; index < steps; index += 1) {
      if (this.activeScreen !== screen) break;
      screen.update(stepS);
    }
    if (
      this.activeScreen === screen &&
      (screen.shouldRenderFrame?.() ?? true)
    ) {
      screen.scene.render();
    }
    this.lastFrameAt = performance.now();
  }

  private readonly handleResize = (): void => {
    window.requestAnimationFrame(() => this.engine.resize());
  };

  private readonly handleGlobalKeyDown = (event: KeyboardEvent): void => {
    if (event.code !== "KeyF" || event.repeat) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void this.canvas.requestFullscreen().catch(() => {
        this.showToast("이 브라우저에서는 전체화면 요청이 차단되었습니다.");
      });
    }
  };

  private readonly handleFirstInteraction = (): void => {
    void this.audioDirector.unlock();
  };

  private readonly handleWindowBlur = (): void => {
    this.audioDirector.setThruster(false);
  };

  private readonly handleVisibilityChange = (): void => {
    this.suspended = document.hidden;
    this.audioDirector.setThruster(false);
    if (!this.suspended) {
      this.lastFrameAt = performance.now();
      this.engine.resize();
    }
  };
}
