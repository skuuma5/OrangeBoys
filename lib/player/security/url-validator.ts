import { z } from "zod";
import type { MediaQuery, PlaybackReportPayload } from "../types";
import { guardUrl } from "./ssrf";

export const sourcesQuerySchema = z
  .object({
    type: z.enum(["movie", "tv"]),
    tmdbId: z
      .string()
      .trim()
      .regex(/^\d{1,12}$/, "tmdbId must be a numeric TMDB identifier"),
    season: z.coerce.number().int().min(1).max(200).optional(),
    episode: z.coerce.number().int().min(1).max(5000).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.type === "tv" && (val.season == null || val.episode == null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "season and episode are required for TV queries",
        path: ["season"],
      });
    }
  });

export const playbackReportSchema = z
  .object({
    token: z.string().trim().min(10).max(512),
    outcome: z.enum(["played", "failed", "stalled"]),
    ttffMs: z.number().int().min(0).max(120_000).optional(),
    errorCode: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9_.-]{1,64}$/)
      .optional(),
  })
  .strict();

export function parseMediaQuery(params: URLSearchParams): MediaQuery {
  const raw = {
    type: params.get("type") ?? "",
    tmdbId: params.get("tmdbId") ?? "",
    season: params.get("season") ?? undefined,
    episode: params.get("episode") ?? undefined,
  };
  return sourcesQuerySchema.parse(raw);
}

export function parsePlaybackReport(body: unknown): PlaybackReportPayload {
  return playbackReportSchema.parse(body);
}

/**
 * Validates that a candidate stream or subtitle URL is a well-formed public HTTP(S) URL.
 */
export function isValidPublicHttpUrl(rawUrl: string): boolean {
  try {
    guardUrl(rawUrl);
    return true;
  } catch {
    return false;
  }
}
