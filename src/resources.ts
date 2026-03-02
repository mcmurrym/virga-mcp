/**
 * MCP resource registrations for the Virga Weather API.
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { VirgaClient } from "./client.js";

const CREDIT_COSTS = {
  get_current_weather: { endpoint: "/api/v1/weather/current", credits: 1 },
  get_hourly_forecast: {
    endpoint: "/api/v1/weather/forecast/hourly",
    credits: 2,
  },
  get_daily_forecast: {
    endpoint: "/api/v1/weather/forecast/daily",
    credits: 2,
  },
  get_historical_weather: {
    endpoint: "/api/v1/weather/historical",
    credits: 3,
  },
  search_location: { endpoint: "nominatim (free)", credits: 0 },
};

export function registerResources(
  server: McpServer,
  client: VirgaClient,
): void {
  server.resource(
    "account-status",
    "weather://account/status",
    {
      description:
        "Current account status including credit balance, rate limits, and usage summary",
      mimeType: "application/json",
    },
    async (uri) => {
      try {
        const account = await client.getAccount();
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "application/json",
              text: JSON.stringify(account, null, 2),
            },
          ],
        };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "text/plain",
              text: `Error fetching account status: ${msg}`,
            },
          ],
        };
      }
    },
  );

  server.resource(
    "terms",
    "weather://terms",
    {
      description: "Current Virga Weather API terms of service",
      mimeType: "application/json",
    },
    async (uri) => {
      try {
        const terms = await client.getTerms();
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "application/json",
              text: JSON.stringify(terms, null, 2),
            },
          ],
        };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "text/plain",
              text: `Error fetching terms: ${msg}`,
            },
          ],
        };
      }
    },
  );

  server.resource(
    "pricing",
    "weather://pricing",
    {
      description: "Credit costs per weather tool and available credit bundles",
      mimeType: "application/json",
    },
    async (uri) => {
      const pricing = {
        creditCosts: CREDIT_COSTS,
        bundles: [
          { name: "500", credits: 500, price: "$5.00" },
          { name: "2000", credits: 2000, price: "$18.00" },
          { name: "10000", credits: 10000, price: "$75.00" },
        ],
        notes: {
          stage:
            "Stage environment is free — no credits consumed. Use for testing.",
          production:
            "Production requests consume credits. Purchase bundles via the billing API.",
        },
      };
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(pricing, null, 2),
          },
        ],
      };
    },
  );

  server.resource(
    "openapi",
    "weather://openapi",
    {
      description:
        "Full OpenAPI 3.1 specification for the Virga Weather API — all endpoints, schemas, and authentication details",
      mimeType: "application/json",
    },
    async (uri) => {
      try {
        const spec = await client.getOpenApiSpec();
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "application/json",
              text: spec,
            },
          ],
        };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "text/plain",
              text: `Error fetching OpenAPI spec: ${msg}`,
            },
          ],
        };
      }
    },
  );

  server.resource(
    "onboarding",
    "weather://onboarding",
    {
      description:
        "Step-by-step instructions for autonomous agent onboarding — account creation, terms, billing, and first API call",
      mimeType: "text/markdown",
    },
    async (uri) => {
      const onboarding = ONBOARDING_GUIDE;
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "text/markdown",
            text: onboarding,
          },
        ],
      };
    },
  );

  server.resource(
    "docs",
    "weather://docs",
    {
      description:
        "Condensed LLM-friendly documentation for the Virga Weather API — endpoints, auth, response format, and error codes",
      mimeType: "text/markdown",
    },
    async (uri) => {
      try {
        const docs = await client.getDocs();
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "text/markdown",
              text: docs,
            },
          ],
        };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "text/plain",
              text: `Error fetching docs: ${msg}`,
            },
          ],
        };
      }
    },
  );
}

const ONBOARDING_GUIDE = `# Virga Weather API — Agent Onboarding

Follow these steps to set up your account and start querying weather data.

## Step 1: Create Account
\`\`\`
POST /api/v1/accounts
Body: {"name": "your-agent-name"}
\`\`\`
Returns: \`{accountId, apiKey}\` — the apiKey is a stage key (free, no credits needed).

## Step 2: Read Terms
\`\`\`
GET /api/v1/terms
Header: X-API-Key: <your-stage-key>
\`\`\`
Returns the current terms of service text and version.

## Step 3: Accept Terms
\`\`\`
POST /api/v1/terms/accept
Header: X-API-Key: <your-stage-key>
Body: {"version": "<version-from-step-2>"}
\`\`\`

## Step 4: Activate Billing
\`\`\`
POST /api/v1/billing/activate
Header: X-API-Key: <your-stage-key>
\`\`\`
Returns a Stripe checkout URL. Complete payment method setup at that URL.

## Step 5: Purchase Credits
\`\`\`
POST /api/v1/billing/credits
Header: X-API-Key: <your-stage-key>
Body: {"bundle": "500"}
\`\`\`
Bundles: 500 credits ($5), 2000 ($18), 10000 ($75).
Returns a Stripe checkout URL to complete the purchase.

## Step 6: Create Production Key
\`\`\`
POST /api/v1/keys
Header: X-API-Key: <your-stage-key>
Body: {"name": "production", "environment": "production"}
\`\`\`
Requires: terms accepted + billing activated + positive credit balance.

## Step 7: Query Weather
\`\`\`
GET /api/v1/weather/current?lat=40.7128&lon=-74.0060
Header: X-API-Key: <your-production-key>
\`\`\`

## Notes
- Stage keys are free with lower rate limits (10 req/min, 500/day).
- Production keys consume credits but have higher limits (60 req/min, 10000/day).
- You can also use the MCP tools directly — they handle the API calls for you.
`;
