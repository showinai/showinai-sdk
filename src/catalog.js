/**
 * @showinai/sdk — Canonical Endpoints, Channels & Content Asset Catalog.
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
  { id: "article_deep", label: "Deep GEO/SEO Article", modality: "doc", unit: "item", available: true },
  { id: "social_post", label: "Social Media Post", modality: "doc", unit: "item", available: true },
  { id: "image_pack", label: "Branded Image Pack", modality: "image", unit: "item", available: true },
  { id: "directory_pitch_kit", label: "Directory Pitch Kit", modality: "doc", unit: "item", available: true },
  { id: "podcast_standard", label: "Podcast (Standard Voice)", modality: "audio", unit: "seconds", defaultDuration: 300, min: 30, max: 1800, step: 30, available: true },
  { id: "podcast_premium_voice", label: "Podcast (Premium Voice)", modality: "audio", unit: "seconds", defaultDuration: 180, min: 30, max: 900, step: 30, available: false },
  { id: "video_standard", label: "Explainer Video (Standard)", modality: "video_long", unit: "seconds", defaultDuration: 120, min: 30, max: 600, step: 30, available: true },
  { id: "video_premium_avatar", label: "Avatar Video (Premium)", modality: "video_long", unit: "seconds", defaultDuration: 60, min: 30, max: 300, step: 30, available: false },
  { id: "video_ai_gen_lite", label: "AI Short Video (Lite)", modality: "video_short", unit: "seconds", defaultDuration: 5, min: 5, max: 30, step: 5, available: true },
  { id: "video_ai_gen_flagship", label: "AI Short Video (Flagship)", modality: "video_short", unit: "seconds", defaultDuration: 5, min: 5, max: 20, step: 5, available: false },
]);
