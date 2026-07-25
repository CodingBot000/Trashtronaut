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
  createMoon,
  createStarfield,
  type EarthVisual,
} from "../celestial/CelestialEnvironment";
import type { SceneScreen, ScreenServices } from "../app/SceneScreen";

export class MainMenuScene implements SceneScreen {
  readonly scene: Scene;
  private readonly earthRoot;
  private readonly clouds;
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
    this.earthRoot = earth.root;
    this.earthRoot.rotation.y = -0.72;
    this.clouds = earth.clouds;
    createMoon(this.scene, new Vector3(-17, 7, 24), 1.35);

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
    this.earthRoot.rotation.y += deltaS * 0.018;
    this.clouds.rotation.y += deltaS * 0.012;
  }

  renderText(): Record<string, unknown> {
    return {
      mode: "menu",
      title: "ORBIT CLUMP",
      options: ["Stage 1 시작", "실제 궤도 검증"],
      settings: this.services.settings,
      renderer: this.services.runtime.renderer,
      visual: {
        earthTexture: {
          format: "KTX2 ETC1S",
          ...this.earth.textureState,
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
        <p class="eyebrow">HAB-01 ORBITAL INCIDENT</p>
        <h1 class="logo">ORBIT <span>CLUMP</span></h1>
        <p class="subtitle">
          안전줄은 끊어졌고, 주변에는 쓰레기가 가득합니다.
          물총과 고무 오리의 반작용으로 움직여 가장 우스운 구조 신호를 완성하세요.
        </p>
        <div class="menu-actions">
          <button class="primary-button" data-start>Stage 1 시작</button>
          <button class="secondary-button" data-orbit>실제 궤도 검증</button>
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
          <span>WASD/QE 회전</span><span>SPACE 추진</span><span>R 역분사</span>
          <span>V 시점</span><span>우클릭 자유 시점</span><span>F 전체화면</span>
          <span>${this.services.runtime.renderer.toUpperCase()} · ${this.services.runtime.compatibility.browser.toUpperCase()}</span>
        </div>
      </main>
    `;
    this.services.uiRoot.append(layer);
    const start = layer.querySelector<HTMLButtonElement>("[data-start]");
    const orbit = layer.querySelector<HTMLButtonElement>("[data-orbit]");
    const quality = layer.querySelector<HTMLSelectElement>("[data-quality]");
    const mute = layer.querySelector<HTMLButtonElement>("[data-mute]");
    const voice = layer.querySelector<HTMLButtonElement>("[data-voice]");
    if (!start || !orbit || !quality || !mute || !voice) {
      throw new Error("Menu controls were not created");
    }

    const startGame = (): void => void this.services.navigate("stage");
    const startOrbit = (): void => void this.services.navigate("orbit");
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
      if (event.key === "Enter") startGame();
    };
    start.addEventListener("click", startGame);
    orbit.addEventListener("click", startOrbit);
    quality.addEventListener("change", changeQuality);
    mute.addEventListener("click", toggleMute);
    voice.addEventListener("click", toggleVoice);
    window.addEventListener("keydown", keyboard);
    this.disposers.push(
      () => start.removeEventListener("click", startGame),
      () => orbit.removeEventListener("click", startOrbit),
      () => quality.removeEventListener("change", changeQuality),
      () => mute.removeEventListener("click", toggleMute),
      () => voice.removeEventListener("click", toggleVoice),
      () => window.removeEventListener("keydown", keyboard),
    );
  }
}
