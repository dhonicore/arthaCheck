/**
 * Keeps displayed finance figures tied to the inputs that produced them.
 *
 * The local engines are verified against the Python golden vectors, so they can
 * render immediately on every edit. A backend result is only promoted when its
 * request key still matches the current inputs; a slower response for older
 * inputs can never overwrite newer figures.
 */

export interface KeyedValue<T> {
  key: string;
  value: T;
}

export function financeRequestKey(
  parts: ReadonlyArray<string | number | boolean | null | undefined>,
): string {
  return parts.map((part) => (part === null || part === undefined ? "—" : String(part))).join("|");
}

export function selectCurrentValue<T>(
  local: T,
  remote: KeyedValue<T> | null | undefined,
  currentKey: string,
): T {
  return remote && remote.key === currentKey ? remote.value : local;
}
