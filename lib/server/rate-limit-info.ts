// What a provider's rate-limit error says, reduced to numbers and a limit label. Used to decide how
// long to wait before one retry, and to write a log line that shows which limit was hit. Nothing here
// returns text from an error body: an organisation id, a key fragment or a prompt cannot come out.

export interface RateLimitInfo {
  /** Which limit was hit, when the provider names it: tokens or requests, per minute or per day. */
  limit?: "tpm" | "rpm" | "tpd" | "rpd";
  /** The limit's size, what was already used, and what this request asked for. */
  max?: number;
  used?: number;
  requested?: number;
  retryAfterMs?: number;
  remainingTokens?: number;
  remainingRequests?: number;
}

/** "6s", "885ms", "1m", "2.5" (seconds) to milliseconds. */
export function durationMs(text: string | undefined, bareUnit: "s" | "ms" = "s"): number | undefined {
  const m = /^\s*([\d.]+)\s*(ms|s|m)?\s*$/i.exec(text ?? "");
  if (!m) return undefined;
  const n = Number(m[1]);
  if (!Number.isFinite(n)) return undefined;
  const unit = (m[2] ?? bareUnit).toLowerCase();
  return Math.round(unit === "ms" ? n : unit === "m" ? n * 60_000 : n * 1000);
}

const number = (v: string | undefined) => {
  const n = Number(v);
  return v !== undefined && Number.isFinite(n) ? n : undefined;
};

export function rateLimitInfo(err: unknown): RateLimitInfo {
  const e = (err ?? {}) as { responseHeaders?: Record<string, string>; responseBody?: string; message?: string };
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(e.responseHeaders ?? {})) headers[name.toLowerCase()] = String(value);
  const text = `${e.responseBody ?? ""} ${e.message ?? ""}`;

  const label = /\((TPM|RPM|TPD|RPD)\)/.exec(text)?.[1]?.toLowerCase() as RateLimitInfo["limit"];
  const fromBody = durationMs(/try again in ([\d.]+\s*(?:ms|s|m)?)/i.exec(text)?.[1]);

  return {
    limit: label,
    max: number(/\bLimit (\d+)/.exec(text)?.[1]),
    used: number(/\bUsed (\d+)/.exec(text)?.[1]),
    requested: number(/\bRequested (\d+)/.exec(text)?.[1]),
    retryAfterMs: durationMs(headers["retry-after"]) ?? fromBody,
    remainingTokens: number(headers["x-ratelimit-remaining-tokens"]),
    remainingRequests: number(headers["x-ratelimit-remaining-requests"]),
  };
}

/** `limit=tpm max=8000 used=6100 requested=3600 retry_after_ms=3190`: only what was found, only numbers and a label. */
export function infoFields(info: RateLimitInfo): string {
  const fields: Array<[string, string | number | undefined]> = [
    ["limit", info.limit],
    ["max", info.max],
    ["used", info.used],
    ["requested", info.requested],
    ["remaining_tokens", info.remainingTokens],
    ["remaining_requests", info.remainingRequests],
    ["retry_after_ms", info.retryAfterMs],
  ];
  return fields
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}=${v}`)
    .join(",");
}
