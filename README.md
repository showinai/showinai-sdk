# @showinai/sdk

Zero-dependency JavaScript & TypeScript SDK for the [ShowInAI Public API](https://www.showinai.com/features/mcp-indexnow-integrations/) — track 4-engine AI search visibility (ChatGPT, Perplexity, Gemini, Google AI Overviews), run technical GEO audits, generate AI short videos, and auto post across 25+ social and blog channels.

## Installation

```bash
npm install @showinai/sdk
```

## Quick Start

```js
import { ShowInAiClient } from "@showinai/sdk";

const client = new ShowInAiClient({
  apiKey: process.env.SHOWINAI_API_KEY,
});

// List connected publishing channels (check `supports_draft` per channel)
const channels = await client.listPublishChannels();

// Save draft-first on blog/CMS channels that support drafts (`supports_draft: true`)
await client.publishContent({
  channels: ["medium", "devto"],
  title: "How to Audit AI Search Visibility",
  body: "# Summary\nCheck /llms.txt, robots.txt, and JSON-LD schema.",
  canonical_url: "https://yourdomain.com/guides/ai-visibility/",
  draft: true,
});

// Publish directly on social channels (`supports_draft: false` rejects `draft: true` with 422)
await client.publishContent({
  channels: ["linkedin", "x"],
  body: "Audit AI search visibility: check /llms.txt, robots.txt, and JSON-LD schema. https://yourdomain.com/guides/ai-visibility/",
  draft: false,
});
```

## Documentation & Links

- [Hosted SEO MCP & REST API](https://www.showinai.com/features/mcp-indexnow-integrations/)
- [Integrations Directory](https://www.showinai.com/integrations/)
- [Get a Free ShowInAI API Key](https://www.showinai.com/register/?plan=mcp_payg_v1)

## License

MIT
