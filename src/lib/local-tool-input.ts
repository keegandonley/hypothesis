export const MAX_LOCAL_INPUT = 1024 * 1024;

export function checkInputLength(text: string): void {
  if (
    text.length > MAX_LOCAL_INPUT ||
    new TextEncoder().encode(text).byteLength > MAX_LOCAL_INPUT
  ) {
    throw new Error("Input exceeds the 1 MiB text limit.");
  }
}

export function parseLocalJson(text: string): unknown {
  checkInputLength(text);

  return JSON.parse(text.replace(/^\uFEFF/, "")) as unknown;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isStringList(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
