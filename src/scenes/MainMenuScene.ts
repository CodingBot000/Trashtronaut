import {
  AbstractEngine,
  ArcRotateCamera,
  Color4,
  Scene,
  Vector3,
} from "@babylonjs/core";
import { QUALITY_PRESETS, type QualityLevel } from "../settings/GameSettings";
import {
  addSpaceLighting,
  createEarth,
  createStarfield,
  type EarthVisual,
} from "../celestial/CelestialEnvironment";
import type {
  SceneScreen,
  ScreenServices,
} from "../app/SceneScreen";

const SHOW_2D_PROTOTYPE_SELECTION = false;

export class MainMenuScene implements SceneScreen {
  readonly scene: Scene;
  private readonly earth: EarthVisual;
  private elapsedS = 0;
  private readonly disposers: Array<() => void> = [];

  private constructor(
    engine: AbstractEngine,
    canvas: HTMLCanvasElement,
    private readonly services: ScreenServices,
  ) {
    this.scene = new Scene(engine);
    this.scene.clearColor = new Color4(0.005, 0.015, 0.05, 1);
    createStarfield(this.scene, 80, services.qualityPreset.starCount);
    addSpaceLighting(this.scene);
    const earth = createEarth(this.scene, {
      radius: 7,
      position: new Vector3(8.5, -2.3, 8),
      name: "menu-earth",
      textureSize: services.qualityPreset.earthTextureSize,
    });
    this.earth = earth;
    this.earth.root.rotation.y = -0.72;
    this.earth.setSunDirection(new Vector3(0.08, 0.25, -0.96));
    const camera = new ArcRotateCamera(
      "menu-camera",
      -1.35,
      1.33,
      24,
      new Vector3(5.5, -1.2, 5),
      this.scene,
    );
    camera.lowerRadiusLimit = 18;
    camera.upperRadiusLimit = 30;
    camera.inputs.clear();
    camera.attachControl(canvas, false);
    this.earth.constrainCamera(camera);
    this.scene.activeCamera = camera;

    this.buildUi();
  }

  static async create(
    engine: AbstractEngine,
    canvas: HTMLCanvasElement,
    services: ScreenServices,
  ): Promise<MainMenuScene> {
    return new MainMenuScene(engine, canvas, services);
  }

  update(deltaS: number): void {
    this.elapsedS += deltaS;
    this.earth.update(deltaS);
  }

  renderText(): Record<string, unknown> {
    return {
      mode: "menu",
      title: "TRASHTRONAUT: ORBIT EATER",
      defaultMode: "orbit-3d",
      options: [
        {
          route: "orbit-3d",
          label: "3D 궤도 모드",
          primary: true,
        },
        ...(SHOW_2D_PROTOTYPE_SELECTION
          ? [
              {
                route: "orbit-2d",
                label: "2D 프로토타입",
                primary: false,
              },
            ]
          : []),
      ],
      hiddenPrototypes: SHOW_2D_PROTOTYPE_SELECTION
        ? []
        : ["orbit-2d"],
      settings: this.services.settings,
      renderer: this.services.runtime.renderer,
      visual: {
        earthTexture: {
          format: "KTX2 ETC1S",
          ...this.earth.textureState,
        },
        earthSystem: {
          dayNightShader: true,
          atmosphere: this.earth.atmosphere.isEnabled(),
          independentCloudRotation: true,
        },
      },
      coordinateSystem: "Babylon render space: origin at scene center, +Y up",
    };
  }

  dispose(): void {
    this.disposers.forEach((dispose) => dispose());
    this.scene.dispose();
  }

  private buildUi(): void {
    const layer = document.createElement("div");
    layer.className = "screen-overlay menu-shell";
    layer.innerHTML = `
      <main class="menu-content">
        <p class="eyebrow">MUNCH-01 / ORBITAL REBOOT</p>
        <h1 class="logo">TRASH <span>TRONAUT</span></h1>
        <p class="subtitle">
          지구는 계속 돌고, 당신도 그렇습니다.
          근접 추격 시점에서 목표를 걸어 함께 가속한 뒤 원하는 순간 놓아
          궤도를 이어가세요.
        </p>
        <div class="menu-actions">
          <button class="primary-button" data-start data-start-3d>
            3D 추격 궤도 진입
          </button>
          ${
            SHOW_2D_PROTOTYPE_SELECTION
              ? `<button class="secondary-button" data-start-2d>
                  2D 프로토타입
                </button>`
              : ""
          }
        </div>
        <section class="menu-settings" aria-label="게임 설정">
          <label>
            <span>그래픽 품질</span>
            <select data-quality>
              ${(["high", "medium", "low"] as const)
                .map(
                  (quality) =>
                    `<option value="${quality}" ${this.services.settings.quality === quality ? "selected" : ""}>${QUALITY_PRESETS[quality].label}</option>`,
                )
                .join("")}
            </select>
          </label>
          <button class="setting-toggle" data-mute aria-pressed="${this.services.settings.muted}">
            오디오 ${this.services.settings.muted ? "끔" : "켬"}
          </button>
          <button class="setting-toggle" data-voice aria-pressed="${this.services.settings.voiceEnabled}">
            관제 음성 ${this.services.settings.voiceEnabled ? "켬" : "끔"}
          </button>
        </section>
        <div class="menu-meta">
          <span>마우스 조준</span><span>좌클릭 유지: 걸고 감기</span>
          <span>좌클릭 놓기: 해제</span><span>우클릭 드래그: 둘러보기</span>
          <span>V 시점 전환</span><span>C 추격 시점 복귀</span>
          <span>R 재시작</span>
          <span>ESC 일시정지</span><span>F 전체화면</span>
          <span>${this.services.runtime.renderer.toUpperCase()} · ${this.services.runtime.compatibility.browser.toUpperCase()}</span>
        </div>
      </main>
    `;
    this.services.uiRoot.append(layer);
    const start3d =
      layer.querySelector<HTMLButtonElement>("[data-start-3d]");
    const start2d =
      layer.querySelector<HTMLButtonElement>("[data-start-2d]");
    const quality = layer.querySelector<HTMLSelectElement>("[data-quality]");
    const mute = layer.querySelector<HTMLButtonElement>("[data-mute]");
    const voice = layer.querySelector<HTMLButtonElement>("[data-voice]");
    if (!start3d || !quality || !mute || !voice) {
      throw new Error("Menu controls were not created");
    }

    const start3dGame = (): void => {
      this.services.run.resetNewRun();
      this.services.run.checkpointStage();
      void this.services.navigate("orbit-3d");
    };
    const start2dGame = (): void =>
      void this.services.navigate("orbit-2d");
    let muted = this.services.settings.muted;
    let voiceEnabled = this.services.settings.voiceEnabled;
    const changeQuality = (): void => {
      const next = quality.value as QualityLevel;
      this.services.setQuality(next);
      this.services.toast(
        `${QUALITY_PRESETS[next].label} 적용 — 다음 장면부터 지구 텍스처도 변경됩니다.`,
        2800,
      );
    };
    const toggleMute = (): void => {
      muted = !muted;
      this.services.setMuted(muted);
      mute.textContent = `오디오 ${muted ? "끔" : "켬"}`;
      mute.setAttribute("aria-pressed", String(muted));
    };
    const toggleVoice = (): void => {
      voiceEnabled = !voiceEnabled;
      this.services.setVoiceEnabled(voiceEnabled);
      voice.textContent = `관제 음성 ${voiceEnabled ? "켬" : "끔"}`;
      voice.setAttribute("aria-pressed", String(voiceEnabled));
    };
    const keyboard = (event: KeyboardEvent): void => {
      if (event.key === "Enter") start3dGame();
    };
    start3d.addEventListener("click", start3dGame);
    start2d?.addEventListener("click", start2dGame);
    quality.addEventListener("change", changeQuality);
    mute.addEventListener("click", toggleMute);
    voice.addEventListener("click", toggleVoice);
    window.addEventListener("keydown", keyboard);
    this.disposers.push(
      () => start3d.removeEventListener("click", start3dGame),
      () => start2d?.removeEventListener("click", start2dGame),
      () => quality.removeEventListener("change", changeQuality),
      () => mute.removeEventListener("click", toggleMute),
      () => voice.removeEventListener("click", toggleVoice),
      () => window.removeEventListener("keydown", keyboard),
    );
  }
}
