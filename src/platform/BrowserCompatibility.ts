import type { AbstractEngine } from "@babylonjs/core";

export type RendererBackend = "webgpu" | "webgl2";

export interface BrowserCompatibilityReport {
  readonly renderer: RendererBackend;
  readonly browser: "chromium" | "edge" | "safari" | "firefox" | "unknown";
  readonly ktx2: boolean;
  readonly webAudio: boolean;
  readonly speechSynthesis: boolean;
  readonly fullscreen: boolean;
  readonly pointerEvents: boolean;
}

export const detectBrowserFamily = (
  userAgent: string,
): BrowserCompatibilityReport["browser"] => {
  if (/Edg\//u.test(userAgent)) return "edge";
  if (/Firefox\//u.test(userAgent)) return "firefox";
  if (/Safari\//u.test(userAgent) && !/Chrome|Chromium|CriOS/u.test(userAgent)) {
    return "safari";
  }
  if (/Chrome|Chromium|CriOS/u.test(userAgent)) return "chromium";
  return "unknown";
};

export const createCompatibilityReport = (
  engine: AbstractEngine,
  renderer: RendererBackend,
): BrowserCompatibilityReport => {
  const caps = engine.getCaps();
  return {
    renderer,
    browser: detectBrowserFamily(navigator.userAgent),
    ktx2: Boolean(
      caps.astc ||
        caps.bptc ||
        caps.s3tc ||
        caps.pvrtc ||
        caps.etc2 ||
        caps.etc1,
    ),
    webAudio: Boolean(
      window.AudioContext ||
        (window as typeof window & { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext,
    ),
    speechSynthesis: "speechSynthesis" in window,
    fullscreen: "requestFullscreen" in document.documentElement,
    pointerEvents: "PointerEvent" in window,
  };
};
