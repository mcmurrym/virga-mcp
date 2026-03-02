import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { VirgaClient } from "./client.js";
import { registerTools } from "./tools.js";

describe("registerTools", () => {
  let server: McpServer;
  let client: VirgaClient;
  const mockFetch = vi.fn();

  beforeEach(() => {
    server = new McpServer({ name: "test", version: "0.0.1" });
    client = new VirgaClient({
      apiKey: "sk_virga_stage_test",
      baseUrl: "https://test.api.virga.dev",
    });
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function mockApiResponse(data: unknown) {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () => Promise.resolve(data),
    });
  }

  function getToolHandler(name: string) {
    const tools = (server as any)._registeredTools;
    return tools[name]?.handler;
  }

  it("registers all expected tools", () => {
    registerTools(server, client);

    const tools = (server as any)._registeredTools;
    const toolNames = Object.keys(tools);

    expect(toolNames).toContain("get_current_weather");
    expect(toolNames).toContain("get_hourly_forecast");
    expect(toolNames).toContain("get_daily_forecast");
    expect(toolNames).toContain("get_historical_weather");
    expect(toolNames).toContain("search_location");
    expect(toolNames).toContain("create_account");
    expect(toolNames).toContain("accept_terms");
    expect(toolNames).toContain("activate_billing");
    expect(toolNames).toContain("purchase_credits");
    expect(toolNames).toContain("get_billing_status");
    expect(toolNames).toContain("list_api_keys");
    expect(toolNames).toContain("create_api_key");
    expect(toolNames).toContain("revoke_api_key");
    expect(toolNames).toContain("get_usage");
    expect(toolNames.length).toBe(14);
  });

  it("get_current_weather calls client and returns formatted result", async () => {
    registerTools(server, client);

    const weatherData = {
      data: {
        temperature: { current: 22, feelsLike: 20, min: 18, max: 25, unit: "celsius" },
        humidity: 65,
        conditions: { description: "clear sky" },
      },
      location: { lat: 40.7, lon: -74, name: "New York" },
      meta: { creditsCost: 1, creditsRemaining: 99 },
    };
    mockApiResponse(weatherData);

    const handler = getToolHandler("get_current_weather");
    const result = await handler({ lat: 40.7, lon: -74 }, {});

    expect(result.content[0].type).toBe("text");
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.data.temperature.current).toBe(22);
    expect(parsed.location.name).toBe("New York");
  });

  it("get_current_weather returns error on API failure", async () => {
    registerTools(server, client);

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: () =>
        Promise.resolve({
          code: "INVALID_API_KEY",
          message: "Invalid API key",
        }),
    });

    const handler = getToolHandler("get_current_weather");
    const result = await handler({ lat: 40.7, lon: -74 }, {});

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Error:");
  });

  it("search_location geocodes a place name", async () => {
    registerTools(server, client);

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve([
          {
            lat: "40.7127281",
            lon: "-74.0060152",
            display_name: "New York, NY, USA",
            type: "city",
          },
        ]),
    });

    const handler = getToolHandler("search_location");
    const result = await handler({ query: "New York" }, {});

    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].lat).toBeCloseTo(40.71, 1);
    expect(parsed[0].name).toContain("New York");
  });

  it("search_location returns empty result message", async () => {
    registerTools(server, client);

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve([]),
    });

    const handler = getToolHandler("search_location");
    const result = await handler({ query: "xyznonexistent" }, {});

    expect(result.content[0].text).toContain("No locations found");
  });

  // --- Account management tools ---

  it("create_account creates account and returns key", async () => {
    registerTools(server, client);

    mockApiResponse({
      accountId: "acc_123",
      apiKey: "sk_virga_stage_abc",
      environment: "stage",
      message: "Account created",
    });

    const handler = getToolHandler("create_account");
    const result = await handler({ name: "test-bot" }, {});

    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.accountId).toBe("acc_123");
    expect(parsed.apiKey).toContain("sk_virga_stage_");
  });

  it("accept_terms sends version", async () => {
    registerTools(server, client);

    mockApiResponse({ message: "Terms accepted" });

    const handler = getToolHandler("accept_terms");
    const result = await handler({ version: "2026-02-28" }, {});

    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.message).toBe("Terms accepted");
  });

  it("activate_billing returns checkout URL with note", async () => {
    registerTools(server, client);

    mockApiResponse({ checkoutUrl: "https://checkout.stripe.com/abc" });

    const handler = getToolHandler("activate_billing");
    const result = await handler({}, {});

    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.checkoutUrl).toContain("stripe.com");
    expect(parsed.note).toContain("browser");
  });

  it("purchase_credits returns checkout URL with price", async () => {
    registerTools(server, client);

    mockApiResponse({ checkoutUrl: "https://checkout.stripe.com/xyz" });

    const handler = getToolHandler("purchase_credits");
    const result = await handler({ bundle: "2000" }, {});

    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.checkoutUrl).toContain("stripe.com");
    expect(parsed.price).toBe("$18.00");
    expect(parsed.bundle).toBe("2000");
  });

  it("get_billing_status returns balance and caps", async () => {
    registerTools(server, client);

    mockApiResponse({
      creditBalance: 450,
      billingActivated: true,
      dailySpendCap: 100,
      monthlySpendCap: 2000,
    });

    const handler = getToolHandler("get_billing_status");
    const result = await handler({}, {});

    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.creditBalance).toBe(450);
    expect(parsed.billingActivated).toBe(true);
  });

  it("create_api_key returns key with warning", async () => {
    registerTools(server, client);

    mockApiResponse({
      apiKey: "sk_virga_prod_xyz",
      keyPrefix: "sk_virga_prod_xyz12",
      environment: "production",
      message: "Key created",
    });

    const handler = getToolHandler("create_api_key");
    const result = await handler({ name: "prod-key", environment: "production" }, {});

    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.apiKey).toContain("sk_virga_prod_");
    expect(parsed.warning).toContain("securely");
  });

  it("revoke_api_key returns warning about permanent revocation", async () => {
    registerTools(server, client);

    mockApiResponse({ message: "Key revoked" });

    const handler = getToolHandler("revoke_api_key");
    const result = await handler({ keyId: "key_abc" }, {});

    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.message).toBe("Key revoked");
    expect(parsed.warning).toContain("permanently revoked");
  });

  it("get_usage returns usage history", async () => {
    registerTools(server, client);

    mockApiResponse({
      usage: [
        { endpoint: "weather.current", creditsCost: 1, timestamp: 1234567890 },
      ],
    });

    const handler = getToolHandler("get_usage");
    const result = await handler({}, {});

    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.usage).toHaveLength(1);
    expect(parsed.usage[0].creditsCost).toBe(1);
  });
});
