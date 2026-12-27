/**
 * @showinai/sdk — Zero-dependency client for https://api.showinai.com/v1/*
 * Strictly aligned with ShowInAI's 26 canonical Public API operations (`#[serde(deny_unknown_fields)]`).
 */

import {
  CONNECT_CHANNELS,
  CONTENT_ASSET_TYPES,
  DEFAULT_API_BASE_URL,
  DEFAULT_DASHBOARD_ORIGIN,
  DEFAULT_MCP_ENDPOINT,
} from "./catalog.js";
import {
  ShowInAiError,
  buildApiError,
  executeFetchWithTimeout,
  getHeader,
  makeIdempotencyKey,
  parseNdjsonLines,
  pickDefined,
  toQueryString,
  tryParseJson,
} from "./transport.js";

export {
  CONNECT_CHANNELS,
  CONTENT_ASSET_TYPES,
  DEFAULT_API_BASE_URL,
  DEFAULT_DASHBOARD_ORIGIN,
  DEFAULT_MCP_ENDPOINT,
  ShowInAiError,
  makeIdempotencyKey,
};

function validateBaseUrl(rawUrl) {
  const cleaned = String(rawUrl || DEFAULT_API_BASE_URL).trim().replace(/\/+$/, "");
  let parsed;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw new Error("ShowInAiClient baseUrl must be a valid URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("ShowInAiClient baseUrl must use http(s)");
  }
  if (parsed.username || parsed.password) {
    throw new Error("ShowInAiClient baseUrl must not contain embedded credentials");
  }
  return cleaned;
}

function requireNonEmptyId(val, name) {
  const s = String(val ?? "").trim();
  if (!s) throw new Error(`ShowInAiClient requires a non-empty ${name}`);
  return s;
}

export class ShowInAiClient {
  /**
   * @param {{ apiKey: string, baseUrl?: string, fetchImpl?: typeof fetch, userAgent?: string, timeoutMs?: number }} opts
   */
  constructor(opts) {
    if (!opts || !opts.apiKey || !String(opts.apiKey).trim()) {
      throw new Error("ShowInAiClient requires a non-empty apiKey (Bearer token)");
    }
    this.apiKey = String(opts.apiKey).trim();
    this.baseUrl = validateBaseUrl(opts.baseUrl);
    this.fetchImpl = opts.fetchImpl || globalThis.fetch;
    this.userAgent = opts.userAgent || "showinai-sdk/1.0.0";
    const rawTimeout = opts.timeoutMs === undefined ? 30_000 : Number(opts.timeoutMs);
    if (!Number.isFinite(rawTimeout) || rawTimeout <= 0) {
      throw new Error("ShowInAiClient timeoutMs must be a positive finite number");
    }
    this.timeoutMs = rawTimeout;
    if (typeof this.fetchImpl !== "function") {
      throw new Error("No fetch implementation available");
    }
  }

  async request(method, path, body = undefined) {
    const headers = {};
    let wireBody;
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      wireBody = JSON.stringify(body);
    }
    const res = await executeFetchWithTimeout(this, path, { method, headers, body: wireBody });
    const rawText = await res.text();
    const parsed = tryParseJson(rawText);
    if (!res.ok) {
      throw buildApiError(res.status, rawText, parsed);
    }
    return parsed;
  }

  // --- 1. Sites & Connection ---

  listSites(query = {}) {
    return this.request("GET", `/v1/sites${toQueryString(query, ["limit", "cursor"])}`);
  }

  async connectSite(req) {
    const channel = String(req?.channel || "").trim().toLowerCase();
    if (!CONNECT_CHANNELS.includes(channel)) {
      throw new Error(`Invalid channel '${channel}'; expected one of ${CONNECT_CHANNELS.join(", ")}`);
    }
    const payload = pickDefined(
      { ...req, channel, idempotency_key: req.idempotency_key || makeIdempotencyKey(`conn_${channel}`) },
      ["channel", "domain", "site_name", "primary_locale", "category_hint", "trigger_initial_scan", "idempotency_key"],
    );
    return this.request("POST", "/v1/sites/connect", payload);
  }

  getSiteSummary(siteId) {
    return this.request("GET", `/v1/sites/${encodeURIComponent(requireNonEmptyId(siteId, "siteId"))}/summary`);
  }

  disconnect() {
    return this.request("POST", "/v1/disconnect", {});
  }

  // --- 2. Technical Readiness & GEO Audits ---

  createAudit(req = {}) {
    const payload = pickDefined(
      { ...req, idempotency_key: req.idempotency_key || makeIdempotencyKey("audit") },
      ["site_id", "url", "profiles", "max_pages", "idempotency_key"],
    );
    return this.request("POST", "/v1/audits", payload);
  }

  getAuditStatus(auditId, query = {}) {
    return this.request("GET", `/v1/audits/${encodeURIComponent(requireNonEmptyId(auditId, "auditId"))}${toQueryString(query, ["include_issues"])}`);
  }

  // --- 3. Intelligence, Prompts & Decisions ---

  queryCitations(siteId, query = {}) {
    const q = query || {};
    const hasEngineFilter = q.engine_filter !== undefined && q.engine_filter !== null && q.engine_filter !== "";
    const hasGapLimit = q.gap_limit !== undefined && q.gap_limit !== null && q.gap_limit !== "";
    const normalized = {
      window_days: q.window_days,
      engine_filter: hasEngineFilter ? q.engine_filter : q.engine,
      gap_limit: hasGapLimit ? q.gap_limit : q.limit,
      cursor: q.cursor,
    };
    return this.request(
      "GET",
      `/v1/sites/${encodeURIComponent(siteId)}/citations${toQueryString(normalized, ["window_days", "engine_filter", "gap_limit", "cursor"])}`,
    );
  }

  queryWeeklyDiff(siteId, query = {}) {
    return this.request("GET", `/v1/sites/${encodeURIComponent(siteId)}/weekly-diff${toQueryString(query, ["window_days"])}`);
  }

  listOnsiteFixes(siteId, query = {}) {
    return this.request("GET", `/v1/sites/${encodeURIComponent(siteId)}/onsite-fixes${toQueryString(query, ["limit"])}`);
  }

  querySearch(siteId, query = {}) {
    return this.request("GET", `/v1/sites/${encodeURIComponent(siteId)}/search${toQueryString(query, ["window_days", "limit", "cursor"])}`);
  }

  queryTraffic(siteId, query = {}) {
    return this.request("GET", `/v1/sites/${encodeURIComponent(siteId)}/traffic${toQueryString(query, ["window_days", "limit", "cursor"])}`);
  }

  queryTechnical(siteId, query = {}) {
    return this.request("GET", `/v1/sites/${encodeURIComponent(siteId)}/technical${toQueryString(query, ["path_filter", "limit", "cursor"])}`);
  }

  listPrompts(siteId) {
    return this.request("GET", `/v1/sites/${encodeURIComponent(siteId)}/prompts`);
  }

  addPrompt(siteId, req) {
    return this.request("POST", `/v1/sites/${encodeURIComponent(siteId)}/prompts`, pickDefined(req || {}, ["prompt_text", "intent", "locale"]));
  }

  ingestBotCrawls(siteId, req) {
    const records = Array.isArray(req?.records)
      ? req.records.map((r) => pickDefined(r || {}, ["utc_day", "bot_name", "verified_hits", "impostor_hits", "ok_2xx", "err_4xx_5xx"]))
      : undefined;
    const payload = pickDefined(
      { ...req, idempotency_key: req?.idempotency_key || makeIdempotencyKey("bot"), records },
      ["idempotency_key", "records"],
    );
    return this.request("POST", `/v1/sites/${encodeURIComponent(siteId)}/signals/bot-crawls`, payload);
  }

  async ingestEdgeLogs(siteId, provider, body, opts = {}) {
    const cleanProvider = String(provider || "").trim().toLowerCase();
    if (!cleanProvider) {
      throw new Error("ingestEdgeLogs requires a non-empty provider");
    }
    const isBinary =
      body instanceof ArrayBuffer ||
      ArrayBuffer.isView(body) ||
      (typeof Blob !== "undefined" && body instanceof Blob);
    const wireBody = Array.isArray(body)
      ? body.map((row) => (typeof row === "string" ? row : JSON.stringify(row))).join("\n")
      : body;
    const contentType =
      opts.contentType ||
      opts.content_type ||
      (opts.gzip || isBinary ? "application/gzip" : "application/x-ndjson");
    const headers = { "Content-Type": contentType };
    const contentEncoding = opts.contentEncoding || opts.content_encoding;
    if (contentEncoding) headers["Content-Encoding"] = String(contentEncoding);
    const vercelSig = opts.vercelSignature || opts.vercel_signature || opts["x-vercel-signature"];
    if (vercelSig) headers["x-vercel-signature"] = String(vercelSig);

    const res = await executeFetchWithTimeout(
      this,
      `/v1/sites/${encodeURIComponent(siteId)}/signals/edge-logs/${encodeURIComponent(cleanProvider)}`,
      { method: "POST", headers, body: wireBody, timeoutMs: opts.timeoutMs },
    );
    const rawText = await res.text();
    const parsed = tryParseJson(rawText);
    if (!res.ok) throw buildApiError(res.status, rawText, parsed);
    return parsed;
  }

  listPendingDecisions(siteId, query = {}) {
    return this.request("GET", `/v1/sites/${encodeURIComponent(siteId)}/decisions${toQueryString(query, ["limit"])}`);
  }

  async exportBiDataset(siteId, dataset, query = {}) {
    const { window: winParam, window_days: windowDays, limit, cursor, format } = query || {};
    let resolvedWindow = winParam;
    if ((resolvedWindow === undefined || resolvedWindow === null || resolvedWindow === "") && windowDays !== undefined && windowDays !== null && windowDays !== "") {
      const wd = String(windowDays).trim();
      resolvedWindow = /^\d+$/.test(wd) ? `${wd}d` : wd;
    }
    const path = `/v1/sites/${encodeURIComponent(siteId)}/bi/${encodeURIComponent(dataset)}${toQueryString({ window: resolvedWindow, limit, cursor, format }, ["window", "limit", "cursor", "format"])}`;
    const wantsNdjson = String(format || "").trim().toLowerCase() === "ndjson";
    const res = await executeFetchWithTimeout(this, path, {
      method: "GET",
      headers: { Accept: wantsNdjson ? "application/x-ndjson, application/json" : "application/json" },
    });
    const rawText = await res.text();
    if (!res.ok) throw buildApiError(res.status, rawText, tryParseJson(rawText));
    const contentType = String(getHeader(res.headers, "content-type") || "").toLowerCase();
    if (wantsNdjson || contentType.includes("ndjson")) {
      return {
        ok: true,
        format: "ndjson",
        ndjson: rawText,
        rows: parseNdjsonLines(rawText),
        snapshot_id: getHeader(res.headers, "x-snapshot-id"),
        next_cursor: getHeader(res.headers, "x-next-cursor"),
        request_id: getHeader(res.headers, "x-request-id"),
      };
    }
    return tryParseJson(rawText);
  }

  // --- 4. Content Studio & Page Drafts ---

  estimateContentCredits(req) {
    return this.request("POST", "/v1/content/estimate", pickDefined(req || {}, ["asset_type", "duration_seconds", "quantity"]));
  }

  generateContent(req) {
    const payload = pickDefined(
      { draft_only: true, ...req, idempotency_key: req?.idempotency_key || makeIdempotencyKey("content") },
      ["asset_type", "topic", "site_id", "brief", "locale", "duration_seconds", "quantity", "draft_only", "idempotency_key"],
    );
    return this.request("POST", "/v1/content", payload);
  }

  getContentStatus(orderId) {
    return this.request("GET", `/v1/content/${encodeURIComponent(requireNonEmptyId(orderId, "orderId"))}`);
  }

  async downloadContentAsset(orderId, opts = {}) {
    const headers = { Accept: opts.accept || "*/*" };
    const range = opts.range ?? opts.Range;
    if (range !== undefined && range !== null && String(range).trim() !== "") headers.Range = String(range).trim();
    const ifRange = opts.ifRange ?? opts.if_range ?? opts["If-Range"];
    if (ifRange !== undefined && ifRange !== null && String(ifRange).trim() !== "") headers["If-Range"] = String(ifRange).trim();
    const res = await executeFetchWithTimeout(
      this,
      `/v1/content/${encodeURIComponent(orderId)}/download`,
      { method: "GET", headers, timeoutMs: opts.timeoutMs },
    );
    if (!res.ok) {
      const rawText = await res.text();
      throw buildApiError(res.status, rawText, tryParseJson(rawText));
    }
    return res;
  }

  generatePageDraft(siteId, req = {}) {
    const payload = pickDefined(
      { ...req, idempotency_key: req.idempotency_key || makeIdempotencyKey("draft") },
      ["target_path", "target_url", "focus_goal", "lang", "engine_mode", "target_prompts", "idempotency_key"],
    );
    return this.request("POST", `/v1/sites/${encodeURIComponent(siteId)}/page-draft`, payload);
  }

  // --- 5. Multi-Platform Cloud Publishing ---

  listPublishChannels(query = {}) {
    return this.request("GET", `/v1/channels${toQueryString(query, ["limit"])}`);
  }

  publishContent(req) {
    const payload = pickDefined(
      { ...req, idempotency_key: req?.idempotency_key || makeIdempotencyKey("pub") },
      ["channels", "site_id", "title", "body", "tags", "canonical_url", "draft", "scheduled_at", "idempotency_key"],
    );
    return this.request("POST", "/v1/publish", payload);
  }

  getDeliveryStatus(deliveryId) {
    return this.request("GET", `/v1/deliveries/${encodeURIComponent(requireNonEmptyId(deliveryId, "deliveryId"))}`);
  }
}
