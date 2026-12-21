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
  }): Promise<ApiEnvelope<any>>;
  getSiteSummary(siteId: string): Promise<ApiEnvelope<any>>;
  disconnect(): Promise<ApiEnvelope<any>>;
  createAudit(req?: {
    site_id?: string;
    url?: string;
    profiles?: string[];
    max_pages?: number;
    idempotency_key?: string;
  }): Promise<ApiEnvelope<any>>;
  getAuditStatus(auditId: string, query?: { include_issues?: boolean }): Promise<ApiEnvelope<any>>;
  queryCitations(siteId: string, query?: { window_days?: number; limit?: number; engine?: string; cursor?: string }): Promise<ApiEnvelope<any>>;
  querySearch(siteId: string, query?: { window_days?: number; limit?: number }): Promise<ApiEnvelope<any>>;
  queryTraffic(siteId: string, query?: { window_days?: number; limit?: number }): Promise<ApiEnvelope<any>>;
  queryTechnical(siteId: string, query?: { limit?: number; severity?: string }): Promise<ApiEnvelope<any>>;
  listPrompts(siteId: string): Promise<ApiEnvelope<any>>;
  addPrompt(siteId: string, req: { prompt_text: string; locale?: string; topic?: string; tags?: string[] }): Promise<ApiEnvelope<any>>;
  listPendingDecisions(siteId: string, query?: { limit?: number }): Promise<ApiEnvelope<any>>;
  exportBiDataset(siteId: string, dataset: string, query?: { window_days?: number; limit?: number; format?: string }): Promise<ApiEnvelope<any>>;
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
  generatePageDraft(siteId: string, req?: {
    target_path?: string;
    target_url?: string;
    focus_goal?: string;
    lang?: string;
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
