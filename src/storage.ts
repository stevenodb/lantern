export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

// Merely touching localStorage or sessionStorage throws when the browser blocks it, hence the functions.
type GetStorage = () => Storage;

export function readIfAllowed(getStorage: GetStorage, key: string): unknown {
  try {
    return JSON.parse(getStorage().getItem(key) ?? "null");
  } catch {
    return undefined;
  }
}

export function writeIfAllowed(getStorage: GetStorage, key: string, value: object) {
  try {
    getStorage().setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
}

export function removeIfAllowed(getStorage: GetStorage, key: string) {
  try {
    getStorage().removeItem(key);
  } catch {
    return;
  }
}
