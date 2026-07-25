import { describe, expect, it } from "vitest";
import { detectBrowserFamily } from "../../src/platform/BrowserCompatibility";

describe("browser compatibility detection", () => {
  it.each([
    [
      "Mozilla/5.0 Chrome/126.0.0.0 Safari/537.36",
      "chromium",
    ],
    [
      "Mozilla/5.0 Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0",
      "edge",
    ],
    [
      "Mozilla/5.0 Version/17.5 Safari/605.1.15",
      "safari",
    ],
    [
      "Mozilla/5.0 Firefox/128.0",
      "firefox",
    ],
  ] as const)("classifies %s", (userAgent, expected) => {
    expect(detectBrowserFamily(userAgent)).toBe(expected);
  });
});
