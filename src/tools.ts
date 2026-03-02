/**
 * MCP tool registrations for the Virga Weather API.
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { VirgaClient } from "./client.js";

const latSchema = z
  .number()
  .min(-90)
  .max(90)
  .describe("Latitude (-90 to 90)");
const lonSchema = z
  .number()
  .min(-180)
  .max(180)
  .describe("Longitude (-180 to 180)");

function formatWeatherSummary(data: Record<string, unknown>): string {
  return JSON.stringify(data, null, 2);
}

function jsonResult(data: unknown) {
  return {
    content: [
      { type: "text" as const, text: JSON.stringify(data, null, 2) },
    ],
  };
}

export function registerTools(server: McpServer, client: VirgaClient): void {
  server.tool(
    "get_current_weather",
    "Get current weather conditions for a location. Returns temperature, humidity, wind, precipitation, and conditions.",
    { lat: latSchema, lon: lonSchema },
    async ({ lat, lon }) => {
      try {
        const result = await client.getCurrentWeather(lat, lon);
        return {
          content: [
            { type: "text", text: formatWeatherSummary(result as never) },
          ],
        };
      } catch (e) {
        return errorResult(e);
      }
    },
  );

  server.tool(
    "get_hourly_forecast",
    "Get hourly weather forecast for a location. Returns up to 120 hours of forecast data.",
    {
      lat: latSchema,
      lon: lonSchema,
      hours: z
        .number()
        .int()
        .min(1)
        .max(120)
        .optional()
        .describe("Number of hours to forecast (1-120, default 24)"),
    },
    async ({ lat, lon, hours }) => {
      try {
        const result = await client.getHourlyForecast(lat, lon, hours);
        return {
          content: [
            { type: "text", text: formatWeatherSummary(result as never) },
          ],
        };
      } catch (e) {
        return errorResult(e);
      }
    },
  );

  server.tool(
    "get_daily_forecast",
    "Get daily weather forecast for a location. Returns up to 16 days of forecast data.",
    {
      lat: latSchema,
      lon: lonSchema,
      days: z
        .number()
        .int()
        .min(1)
        .max(16)
        .optional()
        .describe("Number of days to forecast (1-16, default 7)"),
    },
    async ({ lat, lon, days }) => {
      try {
        const result = await client.getDailyForecast(lat, lon, days);
        return {
          content: [
            { type: "text", text: formatWeatherSummary(result as never) },
          ],
        };
      } catch (e) {
        return errorResult(e);
      }
    },
  );

  server.tool(
    "get_historical_weather",
    "Get historical weather data for a location on a specific date. Returns temperature, humidity, wind, and conditions for that date.",
    {
      lat: latSchema,
      lon: lonSchema,
      date: z
        .string()
        .describe(
          "Date to retrieve weather for (ISO 8601 format, e.g. 2026-01-15)",
        ),
    },
    async ({ lat, lon, date }) => {
      try {
        const result = await client.getHistoricalWeather(lat, lon, date);
        return {
          content: [
            { type: "text", text: formatWeatherSummary(result as never) },
          ],
        };
      } catch (e) {
        return errorResult(e);
      }
    },
  );

  server.tool(
    "search_location",
    "Geocode a place name to latitude/longitude coordinates. Use this to convert city names, addresses, or landmarks into coordinates for weather queries.",
    {
      query: z
        .string()
        .describe(
          'Place name, city, or address to geocode (e.g. "New York", "Tokyo, Japan", "1600 Pennsylvania Ave")',
        ),
    },
    async ({ query }) => {
      try {
        const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=5`;
        const res = await fetch(url, {
          headers: {
            "User-Agent": "virga-mcp/0.1.0",
          },
        });
        if (!res.ok) {
          return {
            content: [
              {
                type: "text",
                text: `Geocoding request failed with status ${res.status}`,
              },
            ],
            isError: true,
          };
        }
        const results = (await res.json()) as Array<{
          lat: string;
          lon: string;
          display_name: string;
          type: string;
        }>;
        if (results.length === 0) {
          return {
            content: [
              {
                type: "text",
                text: `No locations found for "${query}". Try a more specific search.`,
              },
            ],
          };
        }
        const locations = results.map((r) => ({
          lat: parseFloat(r.lat),
          lon: parseFloat(r.lon),
          name: r.display_name,
          type: r.type,
        }));
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(locations, null, 2),
            },
          ],
        };
      } catch (e) {
        return errorResult(e);
      }
    },
  );

  // --- Account Management ---

  server.tool(
    "create_account",
    "Create a new Virga Weather API account. Returns a stage API key for testing. No authentication required.",
    {
      name: z
        .string()
        .describe("Name for your account or agent (e.g. 'my-weather-bot')"),
    },
    async ({ name }) => {
      try {
        const result = await client.createAccount(name);
        return jsonResult(result);
      } catch (e) {
        return errorResult(e);
      }
    },
  );

  server.tool(
    "accept_terms",
    "Accept the Virga Weather API terms of service. Required before creating production keys.",
    {
      version: z
        .string()
        .describe(
          "Terms version to accept (get the current version from get_terms or the weather://terms resource)",
        ),
    },
    async ({ version }) => {
      try {
        const result = await client.acceptTerms(version);
        return jsonResult(result);
      } catch (e) {
        return errorResult(e);
      }
    },
  );

  server.tool(
    "activate_billing",
    "Set up a payment method via Stripe. Returns a checkout URL that must be opened in a browser to complete setup. Required before purchasing credits.",
    {},
    async () => {
      try {
        const result = await client.activateBilling();
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  ...result,
                  note: "Open the checkoutUrl in a browser to complete payment method setup.",
                },
                null,
                2,
              ),
            },
          ],
        };
      } catch (e) {
        return errorResult(e);
      }
    },
  );

  server.tool(
    "purchase_credits",
    "Purchase a credit bundle. Returns a Stripe checkout URL to complete the purchase. Bundles: 500 credits ($5), 2000 ($18), 10000 ($75).",
    {
      bundle: z
        .enum(["500", "2000", "10000"])
        .describe(
          "Credit bundle size: '500' ($5), '2000' ($18), or '10000' ($75)",
        ),
    },
    async ({ bundle }) => {
      try {
        const result = await client.purchaseCredits(bundle);
        const prices: Record<string, string> = {
          "500": "$5.00",
          "2000": "$18.00",
          "10000": "$75.00",
        };
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  ...result,
                  bundle,
                  price: prices[bundle],
                  note: "Open the checkoutUrl in a browser to complete the purchase.",
                },
                null,
                2,
              ),
            },
          ],
        };
      } catch (e) {
        return errorResult(e);
      }
    },
  );

  server.tool(
    "get_billing_status",
    "Get current billing status including credit balance, spend caps, and auto-topup configuration.",
    {},
    async () => {
      try {
        const result = await client.getBillingStatus();
        return jsonResult(result);
      } catch (e) {
        return errorResult(e);
      }
    },
  );

  server.tool(
    "list_api_keys",
    "List all API keys for the account. Shows key prefix, environment, status, and last used timestamp.",
    {},
    async () => {
      try {
        const result = await client.listApiKeys();
        return jsonResult(result);
      } catch (e) {
        return errorResult(e);
      }
    },
  );

  server.tool(
    "create_api_key",
    "Create a new API key. Production keys require accepted terms, activated billing, and positive credit balance.",
    {
      name: z.string().describe("Descriptive name for the key (e.g. 'production-bot')"),
      environment: z
        .enum(["stage", "production"])
        .optional()
        .describe(
          "Key environment: 'stage' (free, lower limits) or 'production' (uses credits, higher limits). Default: stage.",
        ),
    },
    async ({ name, environment }) => {
      try {
        const result = await client.createApiKey(name, environment);
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  ...result,
                  warning:
                    "Store this API key securely — it will not be shown again. Only the key prefix is stored for display.",
                },
                null,
                2,
              ),
            },
          ],
        };
      } catch (e) {
        return errorResult(e);
      }
    },
  );

  server.tool(
    "revoke_api_key",
    "Revoke an API key. WARNING: This is a destructive operation — the key will immediately stop working and cannot be restored.",
    {
      keyId: z.string().describe("ID of the key to revoke (get from list_api_keys)"),
    },
    async ({ keyId }) => {
      try {
        const result = await client.revokeApiKey(keyId);
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  ...result,
                  warning:
                    "Key has been permanently revoked. Any systems using this key will lose access.",
                },
                null,
                2,
              ),
            },
          ],
        };
      } catch (e) {
        return errorResult(e);
      }
    },
  );

  server.tool(
    "get_usage",
    "Get API usage history for the account. Shows endpoint calls, credit costs, and timestamps.",
    {
      startDate: z
        .string()
        .optional()
        .describe("Start date for usage query (ISO 8601 format)"),
      endDate: z
        .string()
        .optional()
        .describe("End date for usage query (ISO 8601 format)"),
    },
    async ({ startDate, endDate }) => {
      try {
        const result = await client.getUsage({
          start: startDate,
          end: endDate,
        });
        return jsonResult(result);
      } catch (e) {
        return errorResult(e);
      }
    },
  );
}

function errorResult(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return {
    content: [{ type: "text" as const, text: `Error: ${msg}` }],
    isError: true,
  };
}
