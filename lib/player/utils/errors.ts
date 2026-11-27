/**
 * Sanitizes errors so internal secrets, query tokens, or stack traces
 * are never leaked in API responses or server logs.
 */

export function sanitizeErrorMessage(err: unknown): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : "Unknown error";

  // Strip full URLs with query strings/tokens so signed URLs or keys are not logged.
  return raw
    .replace(/https?:\/\/[^\s"'`]+/gi, "[redacted-url]")
    .replace(/(token|key|secret|password|authorization)=[^\s&]+/gi, "$1=[redacted]")
    .slice(0, 200);
}

export function logPlayerWarning(scope: string, err: unknown): void {
  console.warn(`[player:${scope}] ${sanitizeErrorMessage(err)}`);
}
