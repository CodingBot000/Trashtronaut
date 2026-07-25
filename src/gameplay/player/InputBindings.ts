const GAMEPLAY_KEY_BY_CODE: Readonly<Record<string, string>> = {
  KeyW: "w",
  KeyA: "a",
  KeyS: "s",
  KeyD: "d",
  KeyQ: "q",
  KeyE: "e",
  KeyR: "r",
  KeyV: "v",
  Space: " ",
  Escape: "escape",
  Digit1: "1",
  Digit2: "2",
  Digit3: "3",
  Digit4: "4",
  F5: "f5",
};

export const normalizeGameplayKey = (code: string, key: string): string =>
  GAMEPLAY_KEY_BY_CODE[code] ?? key.toLowerCase();
