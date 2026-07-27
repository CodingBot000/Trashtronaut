import {
  AbstractEngine,
  ArcRotateCamera,
  Color3,
  Color4,
  MeshBuilder,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import type {
  ResultData,
  SceneScreen,
  ScreenServices,
} from "../app/SceneScreen";
import {
  addSpaceLighting,
  createEarth,
  createStarfield,
  type EarthVisual,
} from "../celestial/CelestialEnvironment";

export class ResultScene implements SceneScreen {
  readonly scene: Scene;
  private readonly cluster: TransformNode;
  private readonly earth: EarthVisual;
  private elapsedS = 0;
  private readonly disposers: Array<() => void> = [];

  private constructor(
    engine: AbstractEngine,
    canvas: HTMLCanvasElement,
    private readonly services: ScreenServices,
    private readonly result: ResultData,
  ) {
    this.scene = new Scene(engine);
    this.scene.clearColor = new Color4(0.003, 0.009, 0.03, 1);
    createStarfield(this.scene, 80, services.qualityPreset.starCount);
    addSpaceLighting(this.scene);
    this.earth = createEarth(this.scene, {
      radius: 14,
      position: new Vector3(0, -19, 18),
      name: "result-earth",
      textureSize: services.qualityPreset.earthTextureSize,
    });

    this.cluster = new TransformNode("result-cluster", this.scene);
    const suitMaterial = new StandardMaterial("result-suit", this.scene);
    suitMaterial.diffuseColor = Color3.FromHexString("#e8f0f6");
    const body = MeshBuilder.CreateCapsule(
      "result-astronaut",
      { height: 2, radius: 0.55, tessellation: 16 },
      this.scene,
    );
    body.parent = this.cluster;
    body.material = suitMaterial;
    const palette = ["#ffcb39", "#55d9ff", "#ec6e45", "#9d7cff", "#79dfae"];
    const displayCount = Math.min(24, Math.max(4, this.result.attachedCount));
    for (let index = 0; index < displayCount; index += 1) {
      const angle = index * 2.39996;
      const distance = 1.1 + Math.sqrt(index) * 0.35;
      const item =
        index % 3 === 0
          ? MeshBuilder.CreateBox(
              `result-item-${index}`,
              { size: 0.48 + (index % 4) * 0.08 },
              this.scene,
            )
          : MeshBuilder.CreateSphere(
              `result-item-${index}`,
              { diameter: 0.5 + (index % 4) * 0.08, segments: 8 },
              this.scene,
            );
      item.position.set(
        Math.cos(angle) * distance,
        (index / displayCount - 0.5) * 3.2,
        Math.sin(angle) * distance,
      );
      item.parent = this.cluster;
      const material = new StandardMaterial(
        `result-item-material-${index}`,
        this.scene,
      );
      material.diffuseColor = Color3.FromHexString(
        palette[index % palette.length] ?? "#ffffff",
      );
      material.emissiveColor = material.diffuseColor.scale(0.14);
      item.material = material;
    }

    const camera = new ArcRotateCamera(
      "result-camera",
      -Math.PI / 2,
      1.18,
      11,
      Vector3.Zero(),
      this.scene,
    );
    camera.attachControl(canvas, true);
    camera.lowerRadiusLimit = 7;
    camera.upperRadiusLimit = 18;

    this.saveBestScore();
    this.buildUi();
  }

  static async create(
    engine: AbstractEngine,
    canvas: HTMLCanvasElement,
    services: ScreenServices,
    result: ResultData,
  ): Promise<ResultScene> {
    return new ResultScene(engine, canvas, services, result);
  }

  update(deltaS: number): void {
    this.elapsedS += deltaS;
    this.earth.update(deltaS);
    this.cluster.rotation.y += deltaS * 0.3;
    this.cluster.rotation.x = Math.sin(this.elapsedS * 0.35) * 0.1;
  }

  renderText(): Record<string, unknown> {
    return {
      mode: "result",
      coordinateSystem: "Babylon render space; result cluster at origin",
      result: this.result,
      options: ["retry", "menu"],
    };
  }

  dispose(): void {
    this.disposers.forEach((dispose) => dispose());
    this.scene.dispose();
  }

  private buildUi(): void {
    const genericCopy = {
      success: {
        eyebrow: "RECOVERY CONFIRMED",
        title: "회수 성공",
        body: "관제: 구조물의 공식 분류는… 덩어리입니다. 그래도 무사히 들어왔군요.",
      },
      "emergency-recovery": {
        eyebrow: "EMERGENCY TOW",
        title: "긴급 견인",
        body: "목표는 달성했지만 회수 링에는 늦었습니다. 구조 드론이 존엄성과 함께 견인했습니다.",
      },
      failure: {
        eyebrow: "MISSION INCOMPLETE",
        title: "청소 미완료",
        body: "괜찮습니다. 궤도에는 내일도 쓰레기가 떠다닙니다. 물총 방향부터 다시 확인해 보세요.",
      },
    }[this.result.outcome];
    const copy =
      this.result.orbitRun && this.result.outcome === "success"
        ? {
            eyebrow: "CORE CAPTURED · RUN STATE RETAINED",
            title: "군사위성 탈취 완료",
            body: "중앙 코어를 회수했습니다. 청사진과 군사 부품은 같은 런의 다음 스테이지가 추가될 때 그대로 넘길 수 있는 상태로 보존됩니다.",
          }
        : genericCopy;
    const blueprintCount = this.result.orbitRun
      ? Object.values(this.result.orbitRun.upgradeRanks).reduce(
          (sum, rank) => sum + rank,
          0,
        )
      : 0;
    const layer = document.createElement("div");
    layer.className = "screen-overlay result-layer";
    layer.innerHTML = `
      <div class="modal">
        <p class="eyebrow">${copy.eyebrow}</p>
        <h1>${copy.title}</h1>
        <p>${copy.body}</p>
        <div class="result-grid">
          <div class="result-stat"><span class="hud-label">최종 점수</span><strong>${this.result.score}</strong></div>
          <div class="result-stat"><span class="hud-label">질량 점수</span><strong>${this.result.massScore}</strong></div>
          <div class="result-stat"><span class="hud-label">부착물</span><strong>${this.result.attachedCount}</strong></div>
          ${
            this.result.orbitRun
              ? `
                <div class="result-stat"><span class="hud-label">조립 레벨</span><strong>Lv.${this.result.orbitRun.assemblyLevel}</strong></div>
                <div class="result-stat"><span class="hud-label">청사진</span><strong>${blueprintCount}</strong></div>
                <div class="result-stat"><span class="hud-label">군사 부품</span><strong>${this.result.militaryParts ?? this.result.orbitRun.installedMilitaryModules.length}/5</strong></div>
              `
              : ""
          }
        </div>
        ${
          this.result.orbitRun
            ? `<p class="result-run-note">폐기물 보너스 ${this.result.resourceBonus ?? 0}/20 · 다음 스테이지 조립 +${this.result.orbitRun.nextStageAssemblyBonus} · 런 진행 데이터 메모리 유지</p>`
            : ""
        }
        <div class="modal-actions">
          <button class="primary-button" data-retry>${this.result.orbitRun ? "새 런 시작" : "다시 출동"}</button>
          <button class="secondary-button" data-menu>메뉴로</button>
        </div>
      </div>
    `;
    this.services.uiRoot.append(layer);
    const retry = layer.querySelector<HTMLButtonElement>("[data-retry]");
    const menu = layer.querySelector<HTMLButtonElement>("[data-menu]");
    if (!retry || !menu) throw new Error("Result controls were not created");
    const retryGame = (): void => {
      this.services.run.resetNewRun();
      this.services.run.checkpointStage();
      void this.services.navigate("stage");
    };
    const goMenu = (): void => void this.services.navigate("menu");
    retry.addEventListener("click", retryGame);
    menu.addEventListener("click", goMenu);
    this.disposers.push(
      () => retry.removeEventListener("click", retryGame),
      () => menu.removeEventListener("click", goMenu),
    );
  }

  private saveBestScore(): void {
    try {
      const previous = Number(localStorage.getItem("orbit-clump-best-score") ?? 0);
      if (this.result.score > previous) {
        localStorage.setItem(
          "orbit-clump-best-score",
          String(this.result.score),
        );
      }
    } catch {
      // Storage is optional; the current result remains available in memory.
    }
  }
}
