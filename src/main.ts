import "./styles/main.css";
import { GameApp } from "./app/GameApp";

const canvas = document.querySelector<HTMLCanvasElement>("#render-canvas");
const uiRoot = document.querySelector<HTMLElement>("#ui-root");
const toastRoot = document.querySelector<HTMLElement>("#toast-root");

if (!canvas || !uiRoot || !toastRoot) {
  throw new Error("ORBIT CLUMP root elements are missing");
}

void GameApp.create(canvas, uiRoot, toastRoot).then((app) => app.start()).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error("ORBIT CLUMP failed to start", error);
  uiRoot.innerHTML = `
    <div class="screen-overlay pause-layer">
      <div class="modal">
        <p class="eyebrow">STARTUP FAILURE</p>
        <h1>궤도 진입 실패</h1>
        <p>${message}</p>
        <button class="primary-button" onclick="location.reload()">다시 시도</button>
      </div>
    </div>
  `;
});
