/**
 * @showinai/sdk — Typed Error Envelope, Payload/Query Encoding & Unified HTTP Transport.
 */

export class ShowInAiError extends Error {
  constructor({ status, code, message, retryable = false, retryAfterSeconds = null, actionUrl = null, requestId = null }) {
    super(message || code || `ShowInAI API error (HTTP ${status})`);
    this.name = "ShowInAiError";
    this.status = status;
    this.code = code || "API_ERROR";
    this.retryable = Boolean(retryable);
    this.retryAfterSeconds = retryAfterSeconds ?? null;
    this.actionUrl = actionUrl ?? null;
    this.requestId = requestId ?? null;
  }
}

/**
 * Generate a contract-valid idempotency key (8..=128 printable ASCII chars, no spaces or ':').
 */
export function makeIdempotencyKey(prefix = "plug") {
  const cleanPrefix = String(prefix || "plug")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 24) || "plug";
  const rand =
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID().replace(/-/g, "")
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`;
  return `${cleanPrefix}_${rand}`.slice(0, 128);
}

/**
 * Strip undefined/null keys so payloads strictly satisfy backend `#[serde(deny_unknown_fields)]`.
 */
export function pickDefined(obj, allowedKeys) {
  const out = {};
  for (const k of allowedKeys) {
    if (obj[k] !== undefined && obj[k] !== null) {
      out[k] = obj[k];
    }
  }
  return out;
}

export function toQueryString(params, allowedKeys) {
  if (!params) return "";
  const sp = new URLSearchParams();
  for (const k of allowedKeys) {
    const v = params[k];
    if (v !== undefined && v !== null && v !== "") {
      sp.set(k, String(v));
    }
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export function tryParseJson(rawText) {
  if (!rawText) return null;
  try {
    return JSON.parse(rawText);
  } catch {
    return null;
  }
}

export function parseNdjsonLines(rawText) {
  if (!rawText) return [];
  const rows = [];
  for (const line of String(rawText).split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    rows.push(JSON.parse(trimmed));
  }
  return rows;
}

export function getHeader(headers, name) {
  if (!headers) return null;
  if (typeof headers.get === "function") {
    return headers.get(name);
  }
  const target = String(name).toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (String(k).toLowerCase() === target) {
      return v == null ? null : String(v);
    }
  }
  return null;
}

export function buildApiError(status, rawText, parsed) {
  const errObj = parsed?.error || parsed || {};
  const safeRaw = typeof rawText === "string" ? rawText.slice(0, 500) : "";
  return new ShowInAiError({
    status,
    code: errObj.code || `HTTP_${status}`,
    message: errObj.message || safeRaw || `Request failed with HTTP ${status}`,
    retryable: errObj.retryable ?? (status === 429 || status >= 500),
    retryAfterSeconds: errObj.retry_after_seconds ?? null,
    actionUrl: errObj.action_url ?? null,
    requestId: parsed?.request_id ?? errObj.request_id ?? null,
  });
}

export async function executeFetchWithTimeout(client, path, { method = "GET", headers = {}, body = undefined, timeoutMs = undefined } = {}) {
  const url = `${client.baseUrl}${path}`;
  const rawTimeout = timeoutMs === undefined ? client.timeoutMs : Number(timeoutMs);
  const effTimeout = Number.isFinite(rawTimeout) && rawTimeout > 0 ? rawTimeout : 30_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), effTimeout);
  try {
    const mergedHeaders = {
      Accept: "application/json",
      Authorization: `Bearer ${client.apiKey}`,
      "User-Agent": client.userAgent,
      ...headers,
    };
    const init = { method, headers: mergedHeaders, redirect: "error", signal: controller.signal };
    if (body !== undefined) {
      init.body = body;
    }
    return await client.fetchImpl(url, init);
  } finally {
    clearTimeout(timer);
  }
}
