/**
 * @showinai/sdk — Zero-dependency client for https://api.showinai.com/v1/*
 * Strictly aligned with ShowInAI's 23 canonical Public API operations (`#[serde(deny_unknown_fields)]`).
 */

export const DEFAULT_API_BASE_URL = "https://api.showinai.com";
export const DEFAULT_MCP_ENDPOINT = "https://mcp.showinai.com/mcp";
export const DEFAULT_DASHBOARD_ORIGIN = "https://www.showinai.com";

export const CONNECT_CHANNELS = Object.freeze([
  "wordpress",
  "shopify",
  "webflow",
  "ghost",
  "custom",
]);

export const CONTENT_ASSET_TYPES = Object.freeze([
  { id: "article_deep", label: "Deep GEO/SEO Article", modality: "doc", unit: "item" },
  { id: "social_post", label: "Social Media Post", modality: "doc", unit: "item" },
  { id: "image_pack", label: "Branded Image Pack", modality: "image", unit: "item" },
  { id: "directory_pitch_kit", label: "Directory Pitch Kit", modality: "doc", unit: "item" },
  { id: "podcast_standard", label: "Podcast (Standard Voice)", modality: "audio", unit: "seconds", defaultDuration: 300, min: 30, max: 1800, step: 30 },
  { id: "podcast_premium_voice", label: "Podcast (Premium Voice)", modality: "audio", unit: "seconds", defaultDuration: 180, min: 30, max: 900, step: 30 },
  { id: "video_standard", label: "Explainer Video (Standard)", modality: "video_long", unit: "seconds", defaultDuration: 120, min: 30, max: 600, step: 30 },
  { id: "video_premium_avatar", label: "Avatar Video (Premium)", modality: "video_long", unit: "seconds", defaultDuration: 60, min: 30, max: 300, step: 30 },
  { id: "video_ai_gen_lite", label: "AI Short Video (Lite)", modality: "video_short", unit: "seconds", defaultDuration: 5, min: 5, max: 30, step: 5 },
  { id: "video_ai_gen_flagship", label: "AI Short Video (Flagship)", modality: "video_short", unit: "seconds", defaultDuration: 5, min: 5, max: 20, step: 5 },
]);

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
 * Strip undefined keys so payloads strictly satisfy backend `#[serde(deny_unknown_fields)]`.
 */
function pickDefined(obj, allowedKeys) {
  const out = {};
  for (const k of allowedKeys) {
    if (obj[k] !== undefined && obj[k] !== null) {
      out[k] = obj[k];
    }
  }
  return out;
}

function toQueryString(params, allowedKeys) {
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

export class ShowInAiClient {
  /**
   * @param {{ apiKey: string, baseUrl?: string, fetchImpl?: typeof fetch, userAgent?: string, timeoutMs?: number }} opts
   */
  constructor(opts) {
    if (!opts || !opts.apiKey || !String(opts.apiKey).trim()) {
      throw new Error("ShowInAiClient requires a non-empty apiKey (Bearer token)");
    }
    this.apiKey = String(opts.apiKey).trim();
    this.baseUrl = String(opts.baseUrl || DEFAULT_API_BASE_URL).replace(/\/+$/, "");
    this.fetchImpl = opts.fetchImpl || globalThis.fetch;
    this.userAgent = opts.userAgent || "showinai-sdk/1.0.0";
    this.timeoutMs = Number(opts.timeoutMs || 30_000);
    if (typeof this.fetchImpl !== "function") {
      throw new Error("No fetch implementation available");
    }
  }

  async request(method, path, body = undefined) {
    const url = `${this.baseUrl}${path}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const headers = {
        Accept: "application/json",
        Authorization: `Bearer ${this.apiKey}`,
        "User-Agent": this.userAgent,
      };
      const init = { method, headers, signal: controller.signal };
      if (body !== undefined) {
        headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(body);
      }
      const res = await this.fetchImpl(url, init);
      const rawText = await res.text();
      let parsed = null;
      try {
        parsed = rawText ? JSON.parse(rawText) : null;
      } catch {
        parsed = null;
      }
      if (!res.ok) {
        const errObj = parsed?.error || parsed || {};
        throw new ShowInAiError({
          status: res.status,
          code: errObj.code || `HTTP_${res.status}`,
          message: errObj.message || rawText || `Request failed with HTTP ${res.status}`,
          retryable: errObj.retryable ?? (res.status === 429 || res.status >= 500),
          retryAfterSeconds: errObj.retry_after_seconds ?? null,
          actionUrl: errObj.action_url ?? null,
          requestId: errObj.request_id ?? null,
        });
      }
      return parsed;
    } finally {
      clearTimeout(timer);
    }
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
      {
        ...req,
        channel,
        idempotency_key: req.idempotency_key || makeIdempotencyKey(`conn_${channel}`),
      },
      ["channel", "domain", "site_name", "primary_locale", "category_hint", "trigger_initial_scan", "idempotency_key"]
    );
    return this.request("POST", "/v1/sites/connect", payload);
  }

  getSiteSummary(siteId) {
    return this.request("GET", `/v1/sites/${encodeURIComponent(siteId)}/summary`);
  }

  disconnect() {
    return this.request("POST", "/v1/disconnect", {});
  }

  // --- 2. Technical Readiness & GEO Audits ---

  createAudit(req = {}) {
    const payload = pickDefined(
      {
        ...req,
        idempotency_key: req.idempotency_key || makeIdempotencyKey("audit"),
      },
      ["site_id", "url", "profiles", "max_pages", "idempotency_key"]
    );
    return this.request("POST", "/v1/audits", payload);
  }

  getAuditStatus(auditId, query = {}) {
    return this.request(
      "GET",
      `/v1/audits/${encodeURIComponent(auditId)}${toQueryString(query, ["include_issues"])}`
    );
  }

  // --- 3. Intelligence, Prompts & Decisions ---

  queryCitations(siteId, query = {}) {
    return this.request(
      "GET",
      `/v1/sites/${encodeURIComponent(siteId)}/citations${toQueryString(query, ["window_days", "limit", "engine", "cursor"])}`
    );
  }

  querySearch(siteId, query = {}) {
    return this.request(
      "GET",
      `/v1/sites/${encodeURIComponent(siteId)}/search${toQueryString(query, ["window_days", "limit"])}`
    );
  }

  queryTraffic(siteId, query = {}) {
    return this.request(
      "GET",
      `/v1/sites/${encodeURIComponent(siteId)}/traffic${toQueryString(query, ["window_days", "limit"])}`
    );
  }

  queryTechnical(siteId, query = {}) {
    return this.request(
      "GET",
      `/v1/sites/${encodeURIComponent(siteId)}/technical${toQueryString(query, ["limit", "severity"])}`
    );
  }

  listPrompts(siteId) {
    return this.request("GET", `/v1/sites/${encodeURIComponent(siteId)}/prompts`);
  }

  addPrompt(siteId, req) {
    const payload = pickDefined(req || {}, ["prompt_text", "locale", "topic", "tags"]);
    return this.request("POST", `/v1/sites/${encodeURIComponent(siteId)}/prompts`, payload);
  }

  listPendingDecisions(siteId, query = {}) {
    return this.request(
      "GET",
      `/v1/sites/${encodeURIComponent(siteId)}/decisions${toQueryString(query, ["limit"])}`
    );
  }

  exportBiDataset(siteId, dataset, query = {}) {
    return this.request(
      "GET",
      `/v1/sites/${encodeURIComponent(siteId)}/bi/${encodeURIComponent(dataset)}${toQueryString(query, ["window_days", "limit", "format"])}`
    );
  }

  // --- 4. Content Studio & Page Drafts ---

  estimateContentCredits(req) {
    const payload = pickDefined(req || {}, ["asset_type", "duration_seconds", "quantity"]);
    return this.request("POST", "/v1/content/estimate", payload);
  }

  generateContent(req) {
    const payload = pickDefined(
      {
        draft_only: true,
        ...req,
        idempotency_key: req?.idempotency_key || makeIdempotencyKey("content"),
      },
      ["asset_type", "topic", "site_id", "brief", "locale", "duration_seconds", "quantity", "draft_only", "idempotency_key"]
    );
    return this.request("POST", "/v1/content", payload);
  }

  getContentStatus(orderId) {
    return this.request("GET", `/v1/content/${encodeURIComponent(orderId)}`);
  }

  generatePageDraft(siteId, req = {}) {
    const payload = pickDefined(
      {
        ...req,
        idempotency_key: req.idempotency_key || makeIdempotencyKey("draft"),
      },
      ["target_path", "target_url", "focus_goal", "lang", "idempotency_key"]
    );
    return this.request("POST", `/v1/sites/${encodeURIComponent(siteId)}/page-draft`, payload);
  }

  // --- 5. Multi-Platform Cloud Publishing ---

  listPublishChannels(query = {}) {
    return this.request("GET", `/v1/channels${toQueryString(query, ["limit"])}`);
  }

  publishContent(req) {
    const payload = pickDefined(
      {
        ...req,
        idempotency_key: req?.idempotency_key || makeIdempotencyKey("pub"),
      },
      ["channels", "site_id", "title", "body", "tags", "canonical_url", "draft", "scheduled_at", "idempotency_key"]
    );
    return this.request("POST", "/v1/publish", payload);
  }

  getDeliveryStatus(deliveryId) {
    return this.request("GET", `/v1/deliveries/${encodeURIComponent(deliveryId)}`);
  }
}
