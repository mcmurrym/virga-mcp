import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { VirgaClient } from "./client.js";
import { registerResources } from "./resources.js";

describe("registerResources", () => {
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

  function getResourceCallback(uri: string) {
    const resources = (server as any)._registeredResources;
    return resources[uri]?.readCallback;
  }

  it("registers all expected resources", () => {
    registerResources(server, client);

    const resources = (server as any)._registeredResources;
    const uris = Object.keys(resources);

    expect(uris).toContain("weather://account/status");
    expect(uris).toContain("weather://terms");
    expect(uris).toContain("weather://pricing");
    expect(uris).toContain("weather://openapi");
    expect(uris).toContain("weather://onboarding");
    expect(uris).toContain("weather://docs");
    expect(uris.length).toBe(6);
  });

  it("account-status resource fetches account data", async () => {
    registerResources(server, client);

    const mockAccount = {
      accountId: "abc123",
      name: "Test Account",
      creditBalance: 450,
      environment: "stage",
    };
    mockApiResponse(mockAccount);

    const callback = getResourceCallback("weather://account/status");
    const result = await callback(new URL("weather://account/status"));

    const content = result.contents[0];
    expect(content.mimeType).toBe("application/json");
    const parsed = JSON.parse(content.text);
    expect(parsed.creditBalance).toBe(450);
    expect(parsed.name).toBe("Test Account");
  });

  it("account-status returns error text on failure", async () => {
    registerResources(server, client);

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: () =>
        Promise.resolve({
          code: "INVALID_API_KEY",
          message: "Invalid API key",
        }),
    });

    const callback = getResourceCallback("weather://account/status");
    const result = await callback(new URL("weather://account/status"));

    expect(result.contents[0].text).toContain("Error fetching account status");
  });

  it("terms resource fetches terms data", async () => {
    registerResources(server, client);

    const mockTerms = {
      version: "2026-02-28",
      text: "Terms of Service...",
      accepted: true,
      acceptedAt: 1709164800,
    };
    mockApiResponse(mockTerms);

    const callback = getResourceCallback("weather://terms");
    const result = await callback(new URL("weather://terms"));

    const parsed = JSON.parse(result.contents[0].text);
    expect(parsed.version).toBe("2026-02-28");
    expect(parsed.accepted).toBe(true);
  });

  it("pricing resource returns static pricing data", async () => {
    registerResources(server, client);

    const callback = getResourceCallback("weather://pricing");
    const result = await callback(new URL("weather://pricing"));

    const parsed = JSON.parse(result.contents[0].text);
    expect(parsed.creditCosts.get_current_weather.credits).toBe(1);
    expect(parsed.creditCosts.get_hourly_forecast.credits).toBe(2);
    expect(parsed.creditCosts.get_historical_weather.credits).toBe(3);
    expect(parsed.bundles).toHaveLength(3);
    expect(parsed.bundles[0]).toEqual({
      name: "500",
      credits: 500,
      price: "$5.00",
    });
  });

  it("openapi resource fetches the OpenAPI spec", async () => {
    registerResources(server, client);

    const specJson = '{"openapi":"3.1.0","info":{"title":"Virga"}}';
    mockFetch.mockResolvedValueOnce({
      ok: true,
      text: () => Promise.resolve(specJson),
    });

    const callback = getResourceCallback("weather://openapi");
    const result = await callback(new URL("weather://openapi"));

    expect(result.contents[0].mimeType).toBe("application/json");
    const parsed = JSON.parse(result.contents[0].text);
    expect(parsed.openapi).toBe("3.1.0");
  });

  it("openapi resource returns error on failure", async () => {
    registerResources(server, client);

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
    });

    const callback = getResourceCallback("weather://openapi");
    const result = await callback(new URL("weather://openapi"));

    expect(result.contents[0].text).toContain("Error fetching OpenAPI spec");
  });

  it("onboarding resource returns static guide", async () => {
    registerResources(server, client);

    const callback = getResourceCallback("weather://onboarding");
    const result = await callback(new URL("weather://onboarding"));

    expect(result.contents[0].mimeType).toBe("text/markdown");
    const text = result.contents[0].text;
    expect(text).toContain("Step 1: Create Account");
    expect(text).toContain("Step 7: Query Weather");
    expect(text).toContain("POST /api/v1/accounts");
  });

  it("docs resource fetches llms.txt content", async () => {
    registerResources(server, client);

    const docsContent = "# Virga API\n\nWeather API docs...";
    mockFetch.mockResolvedValueOnce({
      ok: true,
      text: () => Promise.resolve(docsContent),
    });

    const callback = getResourceCallback("weather://docs");
    const result = await callback(new URL("weather://docs"));

    expect(result.contents[0].mimeType).toBe("text/markdown");
    expect(result.contents[0].text).toContain("Virga API");
  });

  it("docs resource returns error on failure", async () => {
    registerResources(server, client);

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
    });

    const callback = getResourceCallback("weather://docs");
    const result = await callback(new URL("weather://docs"));

    expect(result.contents[0].text).toContain("Error fetching docs");
  });
});
