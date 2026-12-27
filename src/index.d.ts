export declare const DEFAULT_API_BASE_URL: "https://api.showinai.com";
export declare const DEFAULT_MCP_ENDPOINT: "https://mcp.showinai.com/mcp";
export declare const DEFAULT_DASHBOARD_ORIGIN: "https://www.showinai.com";

export type ConnectChannel = "wordpress" | "shopify" | "webflow" | "ghost" | "custom";

export type ContentAssetType =
  | "article_deep"
  | "social_post"
  | "image_pack"
  | "directory_pitch_kit"
  | "podcast_standard"
  | "podcast_premium_voice"
  | "video_standard"
  | "video_premium_avatar"
  | "video_ai_gen_lite"
  | "video_ai_gen_flagship";

export interface ContentAssetMeta {
  id: ContentAssetType;
  label: string;
  modality: "doc" | "image" | "audio" | "video_long" | "video_short";
  unit: "item" | "seconds";
  defaultDuration?: number;
  min?: number;
  max?: number;
  step?: number;
  available: boolean;
}

export declare const CONNECT_CHANNELS: readonly ConnectChannel[];
export declare const CONTENT_ASSET_TYPES: readonly ContentAssetMeta[];

export interface ApiEnvelope<T = unknown> {
  data: T;
  completeness: string;
  generated_at: string;
  stale_at: string | null;
  truncated: boolean;
  next_cursor: string | null;
  request_id: string;
}

export class ShowInAiError extends Error {
  status: number;
  code: string;
  retryable: boolean;
  retryAfterSeconds: number | null;
  actionUrl: string | null;
  requestId: string | null;
  constructor(opts: {
    status: number;
    code?: string;
    message?: string;
    retryable?: boolean;
    retryAfterSeconds?: number | null;
    actionUrl?: string | null;
    requestId?: string | null;
  });
}

export declare function makeIdempotencyKey(prefix?: string): string;

export interface ShowInAiClientOptions {
  apiKey: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  userAgent?: string;
  timeoutMs?: number;
}

export type PromptIntent = "informational" | "commercial" | "transactional" | "navigational";
export type EdgeLogProvider = "cloudflare_logpush" | "vercel_log_drain" | "cloudfront" | "fastly";
export type PageDraftEngineMode = "studio_fast";

export interface BotCrawlDailyRecord {
  utc_day: string;
  bot_name: string;
  verified_hits: number;
  impostor_hits: number;
  ok_2xx: number;
  err_4xx_5xx: number;
}

export interface TokenAttestation {
  verified: boolean;
  binding_scope: "site_scoped" | "owner_scoped";
  owner_id: string;
  site_id: string;
  canonical_origin: string;
  attested_at: string;
}

export interface ConnectSiteResponse {
  status: "existing" | "created";
  owner_id: string;
  site_id: string;
  normalized_domain: string;
  plan_id: string;
  credits_remaining: number;
  paid_credits_remaining?: number;
  free_credits_remaining?: number;
  free_credits_resets_at?: string | null;
  free_credits_scope?: string;
  initial_scan_status?: "queued" | "already_scanned" | "skipped";
  initial_audit_id?: string | null;
  warnings?: string[];
  dashboard_url: string;
  token_attestation: TokenAttestation;
  allowed_target_keys?: string[] | null;
  request_id: string;
}

export interface SiteSummaryResponse {
  site_id: string;
  domain: string;
  brand_name?: string;
  completeness: "complete" | "partial" | "missing_credentials" | "stale" | "upstream_lag";
  generated_at: string;
  stale_at?: string | null;
  visibility: {
    mention_rate_pct?: number | null;
    citation_rate_pct?: number | null;
    top_pick_win_rate_pct?: number | null;
    avg_position?: number | null;
    visibility_delta_pct?: number | null;
    tracked_prompts_count?: number;
    by_engine?: Array<Record<string, unknown>>;
  };
  readiness: {
    score?: number | null;
    monitoring_coverage_score?: number | null;
    scanned_pages?: number | null;
    open_blockers_count?: number;
    total_findings_count?: number | null;
    llms_txt_ok?: boolean | null;
    ai_bots_blocked_count?: number | null;
    last_scan_at?: string | null;
  };
  top_issues?: Array<Record<string, unknown>>;
  top_citation_gaps: Array<{
    url: string;
    domain: string;
    category: string;
    locked?: boolean;
  }>;
  request_id: string;
}

export interface DisconnectResponse {
  disconnected: boolean;
  revoked: boolean;
  auth_mode: "workspace_api_key" | "oauth21_jwt";
  token_id?: string | null;
  revocation_endpoint?: string | null;
  hint?: string | null;
  request_id: string;
}

export interface BiExportJsonResponse<TRow = Record<string, unknown>> {
  ok: boolean;
  dataset: "timeseries" | "pages" | "attributions" | string;
  site_id: string;
  window: string;
  snapshot_id: string;
  total_rows: number;
  limit: number;
  rows: TRow[];
  next_cursor: string | null;
  generated_at: string;
  request_id: string;
}

export interface BiExportNdjsonResponse<TRow = Record<string, unknown>> {
  ok: true;
  format: "ndjson";
  ndjson: string;
  rows: TRow[];
  snapshot_id: string | null;
  next_cursor: string | null;
  request_id: string | null;
}

export interface DownloadContentAssetOptions {
  range?: string;
  Range?: string;
  ifRange?: string;
  if_range?: string;
  "If-Range"?: string;
  accept?: string;
  timeoutMs?: number;
}

export interface IngestEdgeLogsOptions {
  contentType?: string;
  content_type?: string;
  contentEncoding?: string;
  content_encoding?: string;
  vercelSignature?: string;
  vercel_signature?: string;
  "x-vercel-signature"?: string;
  gzip?: boolean;
  timeoutMs?: number;
}

export class ShowInAiClient {
  apiKey: string;
  baseUrl: string;
  constructor(opts: ShowInAiClientOptions);
  request<T = unknown>(method: string, path: string, body?: unknown): Promise<ApiEnvelope<T>>;
  listSites(query?: { limit?: number; cursor?: string }): Promise<ApiEnvelope<any>>;
  connectSite(req: {
    channel: ConnectChannel;
    domain: string;
    site_name?: string;
    primary_locale?: string;
    category_hint?: string;
    trigger_initial_scan?: boolean;
    idempotency_key?: string;
  }): Promise<ConnectSiteResponse>;
  getSiteSummary(siteId: string): Promise<SiteSummaryResponse>;
  disconnect(): Promise<DisconnectResponse>;
  createAudit(req?: {
    site_id?: string;
    url?: string;
    profiles?: string[];
    max_pages?: number;
    idempotency_key?: string;
  }): Promise<ApiEnvelope<any>>;
  getAuditStatus(auditId: string, query?: { include_issues?: boolean }): Promise<ApiEnvelope<any>>;
  queryCitations(
    siteId: string,
    query?: {
      window_days?: number;
      engine_filter?: string;
      gap_limit?: number;
      cursor?: string;
      /** @deprecated Use engine_filter */
      engine?: string;
      /** @deprecated Use gap_limit */
      limit?: number;
    },
  ): Promise<ApiEnvelope<any>>;
  queryWeeklyDiff(siteId: string, query?: { window_days?: number }): Promise<ApiEnvelope<any>>;
  listOnsiteFixes(siteId: string, query?: { limit?: number }): Promise<ApiEnvelope<any>>;
  querySearch(siteId: string, query?: { window_days?: number; limit?: number; cursor?: string }): Promise<ApiEnvelope<any>>;
  queryTraffic(siteId: string, query?: { window_days?: number; limit?: number; cursor?: string }): Promise<ApiEnvelope<any>>;
  queryTechnical(siteId: string, query?: { path_filter?: string; limit?: number; cursor?: string }): Promise<ApiEnvelope<any>>;
  listPrompts(siteId: string): Promise<ApiEnvelope<any>>;
  addPrompt(siteId: string, req: { prompt_text: string; intent?: PromptIntent; locale?: string }): Promise<ApiEnvelope<any>>;
  ingestBotCrawls(siteId: string, req: { idempotency_key?: string; records: BotCrawlDailyRecord[] }): Promise<any>;
  ingestEdgeLogs(
    siteId: string,
    provider: EdgeLogProvider | string,
    body: string | Array<string | Record<string, unknown>> | ArrayBuffer | ArrayBufferView | Blob,
    opts?: IngestEdgeLogsOptions,
  ): Promise<any>;
  listPendingDecisions(siteId: string, query?: { limit?: number }): Promise<ApiEnvelope<any>>;
  exportBiDataset<TRow = Record<string, unknown>>(
    siteId: string,
    dataset: string,
    query: { window?: "7d" | "14d" | "30d" | "90d" | string; window_days?: number; limit?: number; cursor?: string; format: "ndjson" },
  ): Promise<BiExportNdjsonResponse<TRow>>;
  exportBiDataset<TRow = Record<string, unknown>>(
    siteId: string,
    dataset: string,
    query?: { window?: "7d" | "14d" | "30d" | "90d" | string; window_days?: number; limit?: number; cursor?: string; format?: "json" },
  ): Promise<BiExportJsonResponse<TRow>>;
  exportBiDataset<TRow = Record<string, unknown>>(
    siteId: string,
    dataset: string,
    query?: { window?: "7d" | "14d" | "30d" | "90d" | string; window_days?: number; limit?: number; cursor?: string; format?: "json" | "ndjson" | string },
  ): Promise<BiExportJsonResponse<TRow> | BiExportNdjsonResponse<TRow>>;
  estimateContentCredits(req: { asset_type: ContentAssetType; duration_seconds?: number; quantity?: number }): Promise<ApiEnvelope<any>>;
  generateContent(req: {
    asset_type: ContentAssetType;
    topic: string;
    site_id?: string;
    brief?: string;
    locale?: string;
    duration_seconds?: number;
    quantity?: number;
    draft_only?: boolean;
    idempotency_key?: string;
  }): Promise<ApiEnvelope<any>>;
  getContentStatus(orderId: string): Promise<ApiEnvelope<any>>;
  downloadContentAsset(orderId: string, opts?: DownloadContentAssetOptions): Promise<Response>;
  generatePageDraft(siteId: string, req?: {
    target_path?: string;
    target_url?: string;
    focus_goal?: string;
    lang?: string;
    engine_mode?: PageDraftEngineMode;
    target_prompts?: string[];
    idempotency_key?: string;
  }): Promise<ApiEnvelope<any>>;
  listPublishChannels(query?: { limit?: number }): Promise<ApiEnvelope<any>>;
  publishContent(req: {
    channels: string[];
    site_id?: string;
    title?: string;
    body: string;
    tags?: string[];
    canonical_url?: string;
    draft?: boolean;
    scheduled_at?: string;
    idempotency_key?: string;
  }): Promise<ApiEnvelope<any>>;
  getDeliveryStatus(deliveryId: string): Promise<ApiEnvelope<any>>;
}
