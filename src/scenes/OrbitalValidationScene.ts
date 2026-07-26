import {
  AbstractEngine,
  ArcRotateCamera,
  Color3,
  Color4,
  LinesMesh,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Vector3,
} from "@babylonjs/core";
import type { SceneScreen, ScreenServices } from "../app/SceneScreen";
import {
  addSpaceLighting,
  createEarth,
  createMoon,
  createStarfield,
  type EarthVisual,
} from "../celestial/CelestialEnvironment";
import {
  normalizeVec3d,
  scaleVec3d,
  type Vec3d,
} from "../core/math/Vec3d";
import { calculateOrbitMetrics, applyImpulse } from "../orbit/OrbitMetrics";
import {
  DEFAULT_ORBIT_RADIUS_M,
  EARTH,
  circularOrbitSpeed,
} from "../orbit/OrbitalConstants";
import { createCircularOrbit, ReferenceOrbit } from "../orbit/ReferenceOrbit";

export class OrbitalValidationScene implements SceneScreen {
  readonly scene: Scene;
  private readonly referenceOrbit = new ReferenceOrbit();
  private readonly marker: Mesh;
  private readonly earth: EarthVisual;
  private readonly telemetry: HTMLElement;
  private trail: Vector3[] = [];
  private trailMesh: LinesMesh | null = null;
  private timeScale = 100;
  private paused = false;
  private accumulatorS = 0;
  private readonly renderEarthRadius = 7;
  private readonly disposers: Array<() => void> = [];

  private constructor(
    engine: AbstractEngine,
    canvas: HTMLCanvasElement,
    private readonly services: ScreenServices,
  ) {
    this.scene = new Scene(engine);
    this.scene.clearColor = new Color4(0.002, 0.008, 0.028, 1);
    createStarfield(this.scene, 80, services.qualityPreset.starCount);
    addSpaceLighting(this.scene);
    const earthDebug = new URLSearchParams(window.location.search);
    this.earth = createEarth(this.scene, {
      radius: this.renderEarthRadius,
      position: Vector3.Zero(),
      name: "orbit-earth",
      textureSize: services.qualityPreset.earthTextureSize,
      enableCityMarkers: earthDebug.has("earthCities"),
    });
    if (earthDebug.has("earthNight")) this.earth.setTwilight(1);
    createMoon(this.scene, new Vector3(20, 8, 16), 1.1);

    const camera = new ArcRotateCamera(
      "orbit-camera",
      -Math.PI / 2,
      1.08,
      28,
      Vector3.Zero(),
      this.scene,
    );
    camera.lowerRadiusLimit = 16;
    camera.upperRadiusLimit = 45;
    camera.wheelPrecision = 25;
    camera.panningSensibility = 0;
    camera.attachControl(canvas, true);
    this.earth.constrainCamera(camera);

    this.marker = MeshBuilder.CreateSphere(
      "orbiter-marker",
      { diameter: 0.44, segments: 16 },
      this.scene,
    );
    const markerMaterial = new StandardMaterial("orbiter-material", this.scene);
    markerMaterial.disableLighting = true;
    markerMaterial.emissiveColor = Color3.FromHexString("#ffb64d");
    this.marker.material = markerMaterial;

    const initialOrbitLine = Array.from({ length: 129 }, (_, index) => {
      const angle = (index / 128) * Math.PI * 2;
      const radius =
        (DEFAULT_ORBIT_RADIUS_M / EARTH.meanRadiusM) * this.renderEarthRadius;
      return new Vector3(
        Math.cos(angle) * radius,
        0,
        Math.sin(angle) * radius,
      );
    });
    const referenceLine = MeshBuilder.CreateLines(
      "reference-orbit",
      { points: initialOrbitLine },
      this.scene,
    );
    referenceLine.color = Color3.FromHexString("#1f688d");
    referenceLine.alpha = 0.45;

    this.telemetry = this.buildUi();
    this.updateVisuals();
  }

  static async create(
    engine: AbstractEngine,
    canvas: HTMLCanvasElement,
    services: ScreenServices,
  ): Promise<OrbitalValidationScene> {
    return new OrbitalValidationScene(engine, canvas, services);
  }

  update(deltaS: number): void {
    this.earth.update(deltaS);
    if (!this.paused && !this.referenceOrbit.state.reentered) {
      this.accumulatorS += deltaS * this.timeScale;
      const steps = Math.min(600, Math.floor(this.accumulatorS));
      if (steps > 0) {
        this.referenceOrbit.step(steps);
        this.accumulatorS -= steps;
        if (this.referenceOrbit.state.steps % 20 < steps) {
          this.recordTrail();
        }
      }
    }
    this.updateVisuals();
  }

  renderText(): Record<string, unknown> {
    const state = this.referenceOrbit.state;
    const metrics = calculateOrbitMetrics(state);
    return {
      mode: "orbital-validation",
      coordinateSystem:
        "Astro state is Earth-centered meters: +X initial radial outward, +Y initial prograde, +Z orbit normal. Render maps X to +X and Y to +Z.",
      simulation: {
        paused: this.paused,
        timeScale: this.timeScale,
        elapsedS: Math.round(state.elapsedS),
        steps: state.steps,
        reentered: state.reentered,
      },
      player: {
        positionM: state.positionM,
        velocityMps: state.velocityMps,
      },
      metrics: {
        altitudeKm: Number((metrics.altitudeM / 1000).toFixed(2)),
        speedKps: Number((metrics.speedMps / 1000).toFixed(4)),
        periapsisKm: Number((metrics.periapsisAltitudeM / 1000).toFixed(2)),
        apoapsisKm:
          metrics.apoapsisAltitudeM === null
            ? null
            : Number((metrics.apoapsisAltitudeM / 1000).toFixed(2)),
      },
      visual: {
        earthTexture: {
          format: "KTX2 ETC1S",
          ...this.earth.textureState,
        },
        cityMarkersVisible:
          new URLSearchParams(window.location.search).has("earthCities"),
        twilightPreview:
          new URLSearchParams(window.location.search).has("earthNight"),
      },
      controls: {
        reset: "button",
        impulses: ["radial-in", "radial-out", "prograde", "retrograde"],
      },
    };
  }

  dispose(): void {
    this.disposers.forEach((dispose) => dispose());
    this.scene.dispose();
  }

  private buildUi(): HTMLElement {
    const layer = document.createElement("div");
    layer.className = "hud";
    layer.innerHTML = `
      <div class="hud-top">
        <div class="hud-cluster" data-telemetry></div>
        <button class="hud-button" data-menu>메뉴로</button>
      </div>
      <section class="mission-panel">
        <p class="eyebrow">2-BODY VALIDATION</p>
        <h2>400km 지구 저궤도</h2>
        <div class="objective-row"><span>적분기</span><strong>Velocity Verlet · 1s</strong></div>
        <div class="objective-row"><span>원궤도 속도</span><strong>${(circularOrbitSpeed() / 1000).toFixed(4)} km/s</strong></div>
        <div class="objective-row"><span>실제 중력</span><strong>역제곱 법칙</strong></div>
      </section>
      <div class="orbit-controls">
        <button data-scale="1">1×</button>
        <button data-scale="10">10×</button>
        <button class="active" data-scale="100">100×</button>
        <button data-action="pause">일시정지</button>
        <button data-action="radial-in">지구 방향 −10 m/s</button>
        <button data-action="radial-out">지구 반대 +10 m/s</button>
        <button data-action="prograde">접선 +100 m/s</button>
        <button data-action="retrograde">접선 −100 m/s</button>
        <button data-action="reset">초기화</button>
      </div>
    `;
    this.services.uiRoot.append(layer);
    const telemetry = layer.querySelector<HTMLElement>("[data-telemetry]");
    const menu = layer.querySelector<HTMLButtonElement>("[data-menu]");
    if (!telemetry || !menu) throw new Error("Orbit UI was not created");

    const handleClick = (event: Event): void => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
        "button",
      );
      if (!button) return;
      const scale = button.dataset.scale;
      if (scale) {
        this.timeScale = Number(scale);
        layer
          .querySelectorAll("[data-scale]")
          .forEach((element) => element.classList.remove("active"));
        button.classList.add("active");
        return;
      }
      const action = button.dataset.action;
      if (action === "pause") {
        this.paused = !this.paused;
        button.textContent = this.paused ? "계속" : "일시정지";
      } else if (action === "reset") {
        this.referenceOrbit.replaceState(createCircularOrbit());
        this.trail = [];
        this.trailMesh?.dispose();
        this.trailMesh = null;
        this.services.toast("400km 원궤도로 초기화했습니다.");
      } else if (action) {
        this.applyDirectionalImpulse(action);
      }
    };
    const goMenu = (): void => void this.services.navigate("menu");
    layer.addEventListener("click", handleClick);
    menu.addEventListener("click", goMenu);
    this.disposers.push(
      () => layer.removeEventListener("click", handleClick),
      () => menu.removeEventListener("click", goMenu),
    );
    return telemetry;
  }

  private applyDirectionalImpulse(action: string): void {
    const state = this.referenceOrbit.state;
    const radial = normalizeVec3d(state.positionM);
    const tangent = normalizeVec3d(state.velocityMps);
    let impulse: Vec3d;
    if (action === "radial-in") impulse = scaleVec3d(radial, -10);
    else if (action === "radial-out") impulse = scaleVec3d(radial, 10);
    else if (action === "prograde") impulse = scaleVec3d(tangent, 100);
    else impulse = scaleVec3d(tangent, -100);
    this.referenceOrbit.replaceState(applyImpulse(state, impulse));
    this.recordTrail();
    this.services.toast("속도 임펄스를 적용했습니다. 궤적과 근·원지점을 확인하세요.");
  }

  private recordTrail(): void {
    this.trail.push(this.toRenderPosition(this.referenceOrbit.state.positionM));
    if (this.trail.length > 420) this.trail.shift();
    if (this.trail.length < 2) return;
    if (this.trailMesh) {
      this.trailMesh = MeshBuilder.CreateLines(
        "actual-trail",
        { points: this.trail, instance: this.trailMesh },
        this.scene,
      );
    } else {
      this.trailMesh = MeshBuilder.CreateLines(
        "actual-trail",
        { points: this.trail, updatable: true },
        this.scene,
      );
      this.trailMesh.color = Color3.FromHexString("#ff9c46");
    }
  }

  private updateVisuals(): void {
    const state = this.referenceOrbit.state;
    const metrics = calculateOrbitMetrics(state);
    this.marker.position.copyFrom(this.toRenderPosition(state.positionM));
    this.telemetry.innerHTML = `
      <div class="hud-card"><span class="hud-label">시뮬레이션</span><span class="hud-value">${this.formatTime(state.elapsedS)} <small>${this.timeScale}×</small></span></div>
      <div class="hud-card"><span class="hud-label">고도</span><span class="hud-value">${(metrics.altitudeM / 1000).toFixed(1)} <small>km</small></span></div>
      <div class="hud-card"><span class="hud-label">속도</span><span class="hud-value">${(metrics.speedMps / 1000).toFixed(4)} <small>km/s</small></span></div>
      <div class="hud-card"><span class="hud-label">근지점 / 원지점</span><span class="hud-value">${(metrics.periapsisAltitudeM / 1000).toFixed(0)} / ${metrics.apoapsisAltitudeM === null ? "탈출" : (metrics.apoapsisAltitudeM / 1000).toFixed(0)} <small>km</small></span></div>
    `;
    if (state.reentered) {
      this.paused = true;
      this.services.toast("재진입 감지: 궤도가 지구 표면과 교차했습니다.", 4000);
    }
  }

  private toRenderPosition(positionM: Vec3d): Vector3 {
    const scale = this.renderEarthRadius / EARTH.meanRadiusM;
    return new Vector3(
      positionM.x * scale,
      positionM.z * scale,
      positionM.y * scale,
    );
  }

  private formatTime(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainder = Math.floor(seconds % 60);
    return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${remainder.toString().padStart(2, "0")}`;
  }
}
