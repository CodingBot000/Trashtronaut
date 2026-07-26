const PNG_MIME_TYPE = "image/png";
const PNG_EXTENSION = ".png";
const SCREENSHOT_TITLE = "TRASHTRONAUT Screenshot";

/**
 * Local File System Access API types keep this module compatible with DOM
 * type libraries that do not yet declare showSaveFilePicker.
 */
interface ScreenshotWritableFileStream {
  write(data: Blob): Promise<void>;
  close(): Promise<void>;
}

interface ScreenshotFileHandle {
  createWritable(): Promise<ScreenshotWritableFileStream>;
}

export interface ScreenshotFilePickerOptions {
  readonly suggestedName: string;
  readonly types: readonly [
    {
      readonly description: string;
      readonly accept: Readonly<
        Record<
          typeof PNG_MIME_TYPE,
          readonly [typeof PNG_EXTENSION]
        >
      >;
    },
  ];
}

export interface ScreenshotShareData {
  readonly title: string;
  readonly files: readonly File[];
}

type ScreenshotShowSaveFilePicker = (
  options: ScreenshotFilePickerOptions,
) => Promise<ScreenshotFileHandle>;

type ScreenshotCanShare = (data: ScreenshotShareData) => boolean;
type ScreenshotShare = (data: ScreenshotShareData) => Promise<void>;

interface WindowWithSaveFilePicker extends Window {
  readonly showSaveFilePicker?: ScreenshotShowSaveFilePicker;
}

interface NavigatorWithFileShare {
  readonly userAgent: string;
  readonly maxTouchPoints: number;
  readonly canShare?: ScreenshotCanShare;
  readonly share?: ScreenshotShare;
}

export interface ScreenshotSaveEnvironment {
  readonly isMobile: boolean;
  readonly now: () => Date;
  readonly createFile: (blob: Blob, filename: string) => File;
  readonly showSaveFilePicker?: ScreenshotShowSaveFilePicker;
  readonly canShare?: ScreenshotCanShare;
  readonly share?: ScreenshotShare;
  readonly createObjectURL: (blob: Blob) => string;
  readonly openNewTab: (url: string, target: "_blank") => void;
}

export type ScreenshotSaveMethod =
  | "file-picker"
  | "web-share"
  | "new-tab";

export type ScreenshotSaveResult =
  | {
      readonly status: "saved";
      readonly method: "file-picker";
      readonly filename: string;
    }
  | {
      readonly status: "shared";
      readonly method: "web-share";
      readonly filename: string;
    }
  | {
      readonly status: "cancelled";
      readonly method: "file-picker" | "web-share";
      readonly filename: string;
    }
  | {
      readonly status: "opened";
      readonly method: "new-tab";
      readonly filename: string;
      readonly objectUrl: string;
    };

const padTwoDigits = (value: number): string =>
  value.toString().padStart(2, "0");

export const createScreenshotFilename = (
  date: Date = new Date(),
): string => {
  if (!Number.isFinite(date.getTime())) {
    throw new Error("Screenshot date must be valid");
  }
  const year = date.getFullYear().toString().padStart(4, "0");
  const month = padTwoDigits(date.getMonth() + 1);
  const day = padTwoDigits(date.getDate());
  const hours = padTwoDigits(date.getHours());
  const minutes = padTwoDigits(date.getMinutes());
  const seconds = padTwoDigits(date.getSeconds());
  return `trashtronaut-${year}${month}${day}-${hours}${minutes}${seconds}.png`;
};

export const dataUrlToBlob = (dataUrl: string): Blob => {
  const commaIndex = dataUrl.indexOf(",");
  if (commaIndex < 0) {
    throw new Error("PNG data URL is missing its payload");
  }

  const metadata = dataUrl.slice(0, commaIndex);
  if (!/^data:image\/png(?:;[^,]*)?;base64$/iu.test(metadata)) {
    throw new Error("Expected a base64-encoded image/png data URL");
  }

  let binary: string;
  try {
    binary = atob(dataUrl.slice(commaIndex + 1));
  } catch {
    throw new Error("PNG data URL contains invalid base64");
  }

  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: PNG_MIME_TYPE });
};

export const isMobileScreenshotPlatform = (
  userAgent: string,
  maxTouchPoints = 0,
): boolean =>
  /Android|iPhone|iPad|iPod|Mobile/u.test(userAgent) ||
  (/Macintosh/u.test(userAgent) && maxTouchPoints > 1);

const createShareData = (file: File): ScreenshotShareData =>
  Object.freeze({
    title: SCREENSHOT_TITLE,
    files: Object.freeze([file]),
  });

const canShareFile = (
  environment: ScreenshotSaveEnvironment,
  data: ScreenshotShareData,
): boolean => {
  if (environment.share === undefined || environment.canShare === undefined) {
    return false;
  }
  try {
    return environment.canShare(data);
  } catch {
    return false;
  }
};

const isAbortError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "name" in error &&
  error.name === "AbortError";

const pickerOptions = (
  filename: string,
): ScreenshotFilePickerOptions =>
  Object.freeze({
    suggestedName: filename,
    types: Object.freeze([
      Object.freeze({
        description: "PNG image",
        accept: Object.freeze({
          [PNG_MIME_TYPE]: Object.freeze([PNG_EXTENSION] as const),
        }),
      }),
    ] as const),
  });

const saveWithFilePicker = async (
  blob: Blob,
  filename: string,
  showSaveFilePicker: ScreenshotShowSaveFilePicker,
): Promise<ScreenshotSaveResult> => {
  let handle: ScreenshotFileHandle;
  try {
    // Ask for the destination before creating a writable stream or writing.
    handle = await showSaveFilePicker(pickerOptions(filename));
  } catch (error) {
    if (isAbortError(error)) {
      return {
        status: "cancelled",
        method: "file-picker",
        filename,
      };
    }
    throw error;
  }

  const writable = await handle.createWritable();
  await writable.write(blob);
  await writable.close();
  return {
    status: "saved",
    method: "file-picker",
    filename,
  };
};

const saveWithWebShare = async (
  data: ScreenshotShareData,
  filename: string,
  share: ScreenshotShare,
): Promise<ScreenshotSaveResult> => {
  try {
    await share(data);
  } catch (error) {
    if (isAbortError(error)) {
      return {
        status: "cancelled",
        method: "web-share",
        filename,
      };
    }
    throw error;
  }
  return {
    status: "shared",
    method: "web-share",
    filename,
  };
};

export const getPreferredScreenshotSaveMethod = (
  file: File,
  environment: ScreenshotSaveEnvironment =
    createBrowserScreenshotSaveEnvironment(),
): ScreenshotSaveMethod => {
  const shareData = createShareData(file);
  const fileShareAvailable = canShareFile(environment, shareData);

  if (environment.isMobile && fileShareAvailable) {
    return "web-share";
  }
  if (
    !environment.isMobile &&
    environment.showSaveFilePicker !== undefined
  ) {
    return "file-picker";
  }
  return fileShareAvailable ? "web-share" : "new-tab";
};

/**
 * Saves a PNG Blob without silently downloading it.
 *
 * Priority:
 * 1. Mobile with file-capable Web Share
 * 2. Desktop File System Access picker
 * 3. File-capable Web Share
 * 4. A new tab containing the PNG Blob URL
 */
export const saveScreenshotBlob = async (
  blob: Blob,
  environment: ScreenshotSaveEnvironment =
    createBrowserScreenshotSaveEnvironment(),
  filename: string = createScreenshotFilename(environment.now()),
): Promise<ScreenshotSaveResult> => {
  const file = environment.createFile(blob, filename);
  const shareData = createShareData(file);
  const method = getPreferredScreenshotSaveMethod(file, environment);

  if (
    method === "file-picker" &&
    environment.showSaveFilePicker !== undefined
  ) {
    return saveWithFilePicker(
      blob,
      filename,
      environment.showSaveFilePicker,
    );
  }

  if (method === "web-share" && environment.share !== undefined) {
    return saveWithWebShare(shareData, filename, environment.share);
  }

  const objectUrl = environment.createObjectURL(blob);
  environment.openNewTab(objectUrl, "_blank");
  return {
    status: "opened",
    method: "new-tab",
    filename,
    objectUrl,
  };
};

export const createBrowserScreenshotSaveEnvironment =
  (): ScreenshotSaveEnvironment => {
    if (typeof window === "undefined" || typeof navigator === "undefined") {
      throw new Error("Screenshot saving requires a browser environment");
    }

    const browserWindow = window as WindowWithSaveFilePicker;
    const browserNavigator = navigator as unknown as NavigatorWithFileShare;
    const picker = browserWindow.showSaveFilePicker;
    const canShare = browserNavigator.canShare;
    const share = browserNavigator.share;

    return {
      isMobile: isMobileScreenshotPlatform(
        browserNavigator.userAgent,
        browserNavigator.maxTouchPoints,
      ),
      now: () => new Date(),
      createFile: (blob, filename) =>
        new File([blob], filename, { type: PNG_MIME_TYPE }),
      showSaveFilePicker:
        picker === undefined
          ? undefined
          : (options) => picker.call(browserWindow, options),
      canShare:
        canShare === undefined
          ? undefined
          : (data) => canShare.call(browserNavigator, data),
      share:
        share === undefined
          ? undefined
          : (data) => share.call(browserNavigator, data),
      createObjectURL: (blob) => URL.createObjectURL(blob),
      openNewTab: (url, target) => {
        browserWindow.open(url, target, "noopener,noreferrer");
      },
    };
  };
