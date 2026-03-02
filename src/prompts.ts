/**
 * MCP prompt template registrations for the Virga Weather API.
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

export function registerPrompts(server: McpServer): void {
  server.prompt(
    "setup_weather_account",
    "Guided walkthrough to create a Virga Weather API account, accept terms, set up billing, and get a production API key",
    {},
    async () => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: `I need to set up a Virga Weather API account. Please walk me through the complete onboarding process:

1. Create an account by calling POST /api/v1/accounts with a name for my agent
2. Read the terms of service from GET /api/v1/terms
3. Accept the terms by calling POST /api/v1/terms/accept with the version
4. Activate billing via POST /api/v1/billing/activate (I'll need to complete the checkout URL)
5. Purchase credits via POST /api/v1/billing/credits with a bundle size
6. Create a production API key via POST /api/v1/keys

Please guide me through each step, showing the API calls and explaining what's happening. Start with step 1.`,
          },
        },
      ],
    }),
  );

  server.prompt(
    "check_weather",
    "Check the current weather at a location — resolves place names to coordinates automatically",
    {
      location: z
        .string()
        .describe(
          'Place name, city, or address (e.g. "New York", "Tokyo", "London")',
        ),
    },
    async ({ location }) => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: `What's the weather like in ${location}? Use the search_location tool to find the coordinates, then use get_current_weather to get the current conditions. Give me a concise summary including temperature, conditions, humidity, and wind.`,
          },
        },
      ],
    }),
  );

  server.prompt(
    "weather_forecast",
    "Get a weather forecast for a location — daily or hourly",
    {
      location: z
        .string()
        .describe('Place name, city, or address (e.g. "Paris", "Sydney")'),
      type: z
        .enum(["daily", "hourly"])
        .optional()
        .describe("Forecast type: daily (default) or hourly"),
    },
    async ({ location, type }) => {
      const forecastType = type ?? "daily";
      const tool =
        forecastType === "hourly"
          ? "get_hourly_forecast"
          : "get_daily_forecast";
      return {
        messages: [
          {
            role: "user" as const,
            content: {
              type: "text" as const,
              text: `Get the ${forecastType} weather forecast for ${location}. Use search_location to find coordinates, then use ${tool} to get the forecast. Summarize the key trends — temperature changes, precipitation chances, and any notable weather events.`,
            },
          },
        ],
      };
    },
  );
}
