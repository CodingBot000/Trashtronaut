import { describe, expect, it, vi } from "vitest";
import {
  createScreenshotFilename,
  dataUrlToBlob,
  getPreferredScreenshotSaveMethod,
  isMobileScreenshotPlatform,
  saveScreenshotBlob,
  type ScreenshotFilePickerOptions,
  type ScreenshotSaveEnvironment,
  type ScreenshotShareData,
} from "../../src/platform/ScreenshotSave";

const PNG_DATA_URL = "data:image/png;base64,iVBORw0KGgo=";
const FIXED_DATE = new Date(2026, 6, 26, 9, 8, 7);
const FIXED_FILENAME = "trashtronaut-20260726-090807.png";

const environment = (
  overrides: Partial<ScreenshotSaveEnvironment> = {},
): ScreenshotSaveEnvironment => ({
  isMobile: false,
  now: () => FIXED_DATE,
  createFile: (blob, filename) =>
    new File([blob], filename, { type: "image/png" }),
  createObjectURL: () => "blob:test-screenshot",
  openNewTab: () => undefined,
  ...overrides,
});

describe("PNG screenshot conversion and naming", () => {
  it("converts a PNG data URL into the original binary Blob", async () => {
    const blob = dataUrlToBlob(PNG_DATA_URL);

    expect(blob.type).toBe("image/png");
    expect([...new Uint8Array(await blob.arrayBuffer())]).toEqual([
      137, 80, 78, 71, 13, 10, 26, 10,
    ]);
  });

  it("rejects non-PNG and malformed data URLs", () => {
    expect(() =>
      dataUrlToBlob("data:image/jpeg;base64,AAAA"),
    ).toThrow(/image\/png/);
    expect(() =>
      dataUrlToBlob("data:image/png;base64,%%%"),
    ).toThrow(/invalid base64/);
  });

  it("creates a local-time timestamped PNG filename", () => {
    expect(createScreenshotFilename(FIXED_DATE)).toBe(FIXED_FILENAME);
  });

  it("recognizes touch iPadOS and common mobile user agents", () => {
    expect(isMobileScreenshotPlatform("Mozilla/5.0 (Linux; Android 15)")).toBe(
      true,
    );
    expect(
      isMobileScreenshotPlatform(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)",
        5,
      ),
    ).toBe(true);
    expect(
      isMobileScreenshotPlatform(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)",
        0,
      ),
    ).toBe(false);
  });
});

describe("screenshot save routing", () => {
  it("prefers file-capable Web Share on mobile even when a picker exists", async () => {
    const picker = vi.fn();
    const share = vi.fn(
      async (_data: ScreenshotShareData) => undefined,
    );
    const saveEnvironment = environment({
      isMobile: true,
      showSaveFilePicker: picker,
      canShare: ({ files }) => files.length === 1,
      share,
    });
    const blob = dataUrlToBlob(PNG_DATA_URL);
    const result = await saveScreenshotBlob(blob, saveEnvironment);

    expect(result).toEqual({
      status: "shared",
      method: "web-share",
      filename: FIXED_FILENAME,
    });
    expect(picker).not.toHaveBeenCalled();
    expect(share).toHaveBeenCalledOnce();
    const shareData = share.mock.calls[0]?.[0];
    expect(shareData?.files[0]).toBeInstanceOf(File);
    expect(shareData?.files[0]?.name).toBe(FIXED_FILENAME);
    expect(shareData?.files[0]?.type).toBe("image/png");
  });

  it("asks for a desktop destination before writing and closing the PNG", async () => {
    const calls: string[] = [];
    const writtenBlobTypes: string[] = [];
    const picker = vi.fn(async (options: ScreenshotFilePickerOptions) => {
      calls.push("picker");
      expect(options.suggestedName).toBe(FIXED_FILENAME);
      expect(options.types[0].accept).toEqual({
        "image/png": [".png"],
      });
      return {
        createWritable: async () => {
          calls.push("createWritable");
          return {
            write: async (blob: Blob) => {
              calls.push("write");
              writtenBlobTypes.push(blob.type);
            },
            close: async () => {
              calls.push("close");
            },
          };
        },
      };
    });
    const share = vi.fn(
      async (_data: ScreenshotShareData) => undefined,
    );

    const result = await saveScreenshotBlob(
      dataUrlToBlob(PNG_DATA_URL),
      environment({
        showSaveFilePicker: picker,
        canShare: () => true,
        share,
      }),
    );

    expect(result.method).toBe("file-picker");
    expect(result.status).toBe("saved");
    expect(calls).toEqual(["picker", "createWritable", "write", "close"]);
    expect(writtenBlobTypes).toEqual(["image/png"]);
    expect(share).not.toHaveBeenCalled();
  });

  it("treats a desktop picker AbortError as cancellation", async () => {
    const aborted = Object.assign(new Error("cancelled"), {
      name: "AbortError",
    });

    await expect(
      saveScreenshotBlob(
        dataUrlToBlob(PNG_DATA_URL),
        environment({
          showSaveFilePicker: async () => {
            throw aborted;
          },
        }),
      ),
    ).resolves.toEqual({
      status: "cancelled",
      method: "file-picker",
      filename: FIXED_FILENAME,
    });
  });

  it("uses Web Share on desktop when the file picker is unavailable", async () => {
    const share = vi.fn(
      async (_data: ScreenshotShareData) => undefined,
    );
    const saveEnvironment = environment({
      canShare: ({ files }) => files[0]?.type === "image/png",
      share,
    });
    const blob = dataUrlToBlob(PNG_DATA_URL);
    const file = saveEnvironment.createFile(blob, FIXED_FILENAME);
    expect(
      getPreferredScreenshotSaveMethod(file, saveEnvironment),
    ).toBe("web-share");

    const result = await saveScreenshotBlob(blob, saveEnvironment);

    expect(result.method).toBe("web-share");
    expect(result.status).toBe("shared");
    expect(share).toHaveBeenCalledOnce();
  });

  it("opens a Blob URL in a new tab without initiating a download", async () => {
    const createObjectURL = vi.fn(
      (_blob: Blob) => "blob:trashtronaut-png",
    );
    const openNewTab = vi.fn();
    const result = await saveScreenshotBlob(
      dataUrlToBlob(PNG_DATA_URL),
      environment({
        isMobile: true,
        showSaveFilePicker: vi.fn(),
        canShare: () => false,
        share: vi.fn(
          async (_data: ScreenshotShareData) => undefined,
        ),
        createObjectURL,
        openNewTab,
      }),
    );

    expect(result).toEqual({
      status: "opened",
      method: "new-tab",
      filename: FIXED_FILENAME,
      objectUrl: "blob:trashtronaut-png",
    });
    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(createObjectURL.mock.calls[0]?.[0]).toBeInstanceOf(Blob);
    expect(openNewTab).toHaveBeenCalledWith(
      "blob:trashtronaut-png",
      "_blank",
    );
  });
});
