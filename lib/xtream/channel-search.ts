export interface SearchableChannel {
  id: string;
  name: string;
  channelNumber: number | null;
}

/**
 * Normalizes text for accent-, case-, and punctuation-insensitive matching.
 * Example: "CA - MUCH MUSIC SD" -> "ca much music sd"
 *          "QUÉBEC" -> "quebec"
 */
export function normalizeSearchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\u0370-\u1fff\u3040-\u30ff\u4e00-\u9fff]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenizeSearchQuery(query: string): string[] {
  const norm = normalizeSearchText(query);
  if (!norm) return [];
  return norm.split(" ");
}

/**
 * Returns a positive relevance score if the channel matches all query tokens
 * (in any order, across channel name, channel number, or optional extra text),
 * or 0 if it does not match.
 */
export function scoreChannelMatch(
  channel: SearchableChannel,
  tokens: string[],
  normQuery: string,
  extraText?: string
): number {
  if (tokens.length === 0) return 0;

  const normName = normalizeSearchText(channel.name);
  const numStr =
    channel.channelNumber !== null && channel.channelNumber !== undefined
      ? String(channel.channelNumber)
      : "";
  const normExtra = extraText ? normalizeSearchText(extraText) : "";

  for (const tok of tokens) {
    const inName = normName.includes(tok);
    const inNum = numStr.includes(tok);
    const inExtra = normExtra ? normExtra.includes(tok) : false;
    if (!inName && !inNum && !inExtra) {
      return 0;
    }
  }

  let score = 10;

  // Channel number relevance
  if (numStr) {
    if (numStr === normQuery) {
      score += 10000;
    } else if (tokens.length === 1 && numStr.startsWith(normQuery)) {
      score += 5000;
    } else if (tokens.some((tok) => numStr.includes(tok))) {
      score += 1500;
    }
  }

  // Channel name relevance
  if (normName) {
    if (normName === normQuery) {
      score += 9000;
    } else if (normName.startsWith(normQuery)) {
      score += 4000;
    } else if (normName.includes(normQuery)) {
      score += 2500;
      if (` ${normName}`.includes(` ${normQuery}`)) {
        score += 800;
      }
    }

    const words = normName.split(" ");
    let nameTokenMatches = 0;
    let inOrder = true;
    let prevPos = 0;

    for (const tok of tokens) {
      if (words.includes(tok)) {
        score += 400;
        nameTokenMatches++;
      } else if (words.some((w) => w.startsWith(tok))) {
        score += 200;
        nameTokenMatches++;
      } else if (normName.includes(tok)) {
        score += 80;
        nameTokenMatches++;
      }

      const pos = normName.indexOf(tok, prevPos);
      if (pos >= 0) {
        prevPos = pos + tok.length;
      } else {
        inOrder = false;
      }
    }

    if (tokens.length > 1 && nameTokenMatches === tokens.length && inOrder) {
      score += 300;
    }

    // Prefer shorter/cleaner names when match quality is otherwise tied
    score += Math.max(0, 200 - normName.length);
  }

  return score;
}

export function searchAndRankChannels<T extends SearchableChannel>(
  channels: readonly T[],
  query: string,
  options?: {
    limit?: number;
    getExtraText?: (channel: T) => string | undefined;
  }
): { results: T[]; total: number } {
  const tokens = tokenizeSearchQuery(query);
  if (tokens.length === 0) {
    return { results: [], total: 0 };
  }

  const normQuery = tokens.join(" ");
  const limit = options?.limit ?? 40;
  const getExtraText = options?.getExtraText;

  const scored: Array<{ channel: T; score: number }> = [];
  for (const ch of channels) {
    const extra = getExtraText ? getExtraText(ch) : undefined;
    const score = scoreChannelMatch(ch, tokens, normQuery, extra);
    if (score > 0) {
      scored.push({ channel: ch, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const aNum = a.channel.channelNumber ?? Number.MAX_SAFE_INTEGER;
    const bNum = b.channel.channelNumber ?? Number.MAX_SAFE_INTEGER;
    if (aNum !== bNum) return aNum - bNum;
    return a.channel.name.localeCompare(b.channel.name);
  });

  return {
    results: scored.slice(0, limit).map((item) => item.channel),
    total: scored.length,
  };
}
