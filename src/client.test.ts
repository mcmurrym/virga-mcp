import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { VirgaClient, VirgaApiError } from "./client.js";

describe("VirgaClient", () => {
  let client: VirgaClient;
  const mockFetch = vi.fn();

  beforeEach(() => {
    mockFetch.mockReset();
    client = new VirgaClient({
      apiKey: "sk_virga_stage_test123",
      baseUrl: "https://test.api.virga.dev",
    });
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function mockResponse(data: unknown, status = 200) {
    mockFetch.mockResolvedValueOnce({
      ok: status >= 200 && status < 300,
      status,
      json: () => Promise.resolve(data),
    });
  }

  describe("constructor", () => {
    it("strips trailing slash from base URL", () => {
      const c = new VirgaClient({
        apiKey: "key",
        baseUrl: "https://example.com/",
      });
      // Access private via any for testing
      expect((c as any).baseUrl).toBe("https://example.com");
    });

    it("uses default base URL when not provided", () => {
      const c = new VirgaClient({ apiKey: "key" });
      expect((c as any).baseUrl).toBe("https://api.virga.dev");
    });
  });

  describe("getCurrentWeather", () => {
    it("sends correct request", async () => {
      const mockData = {
        data: { temperature: { current: 20 } },
        location: { lat: 40.7, lon: -74 },
        meta: { creditsCost: 1 },
      };
      mockResponse(mockData);

      const result = await client.getCurrentWeather(40.7, -74);

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining(
          "/api/v1/weather/current?lat=40.7&lon=-74",
        ),
        expect.objectContaining({
          method: "GET",
          headers: expect.objectContaining({
            "X-API-Key": "sk_virga_stage_test123",
          }),
        }),
      );
      expect(result).toEqual(mockData);
    });
  });

  describe("getHourlyForecast", () => {
    it("includes hours param when provided", async () => {
      mockResponse({ data: [], meta: {} });
      await client.getHourlyForecast(40.7, -74, 48);

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining("hours=48"),
        expect.anything(),
      );
    });

    it("omits hours param when not provided", async () => {
      mockResponse({ data: [], meta: {} });
      await client.getHourlyForecast(40.7, -74);

      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).not.toContain("hours=");
    });
  });

  describe("getDailyForecast", () => {
    it("includes days param when provided", async () => {
      mockResponse({ data: [], meta: {} });
      await client.getDailyForecast(40.7, -74, 14);

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining("days=14"),
        expect.anything(),
      );
    });
  });

  describe("getHistoricalWeather", () => {
    it("sends date param", async () => {
      mockResponse({ data: {}, meta: {} });
      await client.getHistoricalWeather(40.7, -74, "2026-01-15");

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining("date=2026-01-15"),
        expect.anything(),
      );
    });
  });

  describe("getAccount", () => {
    it("fetches account details", async () => {
      const mockAccount = { accountId: "abc", name: "Test", creditBalance: 100 };
      mockResponse(mockAccount);

      const result = await client.getAccount();
      expect(result).toEqual(mockAccount);
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining("/api/v1/account"),
        expect.anything(),
      );
    });
  });

  describe("getTerms", () => {
    it("fetches terms", async () => {
      const mockTerms = { version: "2026-02-28", text: "Terms...", accepted: true };
      mockResponse(mockTerms);

      const result = await client.getTerms();
      expect(result).toEqual(mockTerms);
    });
  });

  describe("getBillingStatus", () => {
    it("fetches billing status", async () => {
      const mockBilling = { creditBalance: 500, billingActivated: true };
      mockResponse(mockBilling);

      const result = await client.getBillingStatus();
      expect(result).toEqual(mockBilling);
    });
  });

  describe("createAccount", () => {
    it("sends POST without auth header", async () => {
      mockResponse({ accountId: "abc", apiKey: "sk_virga_stage_xyz", environment: "stage" });
      await client.createAccount("my-bot");

      const [url, opts] = mockFetch.mock.calls[0];
      expect(url).toContain("/api/v1/accounts");
      expect(opts.method).toBe("POST");
      expect(opts.headers["X-API-Key"]).toBeUndefined();
      expect(JSON.parse(opts.body)).toEqual({ name: "my-bot" });
    });
  });

  describe("acceptTerms", () => {
    it("sends version in body", async () => {
      mockResponse({ message: "Terms accepted" });
      await client.acceptTerms("2026-02-28");

      const [url, opts] = mockFetch.mock.calls[0];
      expect(url).toContain("/api/v1/terms/accept");
      expect(JSON.parse(opts.body)).toEqual({ version: "2026-02-28" });
    });
  });

  describe("activateBilling", () => {
    it("returns checkout URL", async () => {
      mockResponse({ checkoutUrl: "https://checkout.stripe.com/abc" });
      const result = await client.activateBilling();
      expect(result.checkoutUrl).toContain("stripe.com");
    });
  });

  describe("purchaseCredits", () => {
    it("sends bundle in body", async () => {
      mockResponse({ checkoutUrl: "https://checkout.stripe.com/xyz" });
      await client.purchaseCredits("2000");

      const [, opts] = mockFetch.mock.calls[0];
      expect(JSON.parse(opts.body)).toEqual({ bundle: "2000" });
    });
  });

  describe("listApiKeys", () => {
    it("fetches keys list", async () => {
      mockResponse({ keys: [{ keyPrefix: "sk_virga_stage_abc", status: "active" }] });
      const result = await client.listApiKeys();
      expect(result.keys).toHaveLength(1);
    });
  });

  describe("createApiKey", () => {
    it("sends name and environment", async () => {
      mockResponse({ apiKey: "sk_virga_prod_xyz", keyPrefix: "sk_virga_prod_xyz12" });
      await client.createApiKey("prod-key", "production");

      const [, opts] = mockFetch.mock.calls[0];
      expect(JSON.parse(opts.body)).toEqual({ name: "prod-key", environment: "production" });
    });
  });

  describe("revokeApiKey", () => {
    it("sends DELETE to key endpoint", async () => {
      mockResponse({ message: "Key revoked" });
      await client.revokeApiKey("key_abc");

      const [url, opts] = mockFetch.mock.calls[0];
      expect(url).toContain("/api/v1/keys/key_abc");
      expect(opts.method).toBe("DELETE");
    });
  });

  describe("error handling", () => {
    it("throws VirgaApiError on non-ok response", async () => {
      mockResponse(
        { error: "Unauthorized", code: "INVALID_API_KEY", message: "Invalid key" },
        401,
      );

      await expect(client.getCurrentWeather(40.7, -74)).rejects.toThrow(
        VirgaApiError,
      );
    });

    it("includes status code and error code", async () => {
      mockResponse(
        { error: "Forbidden", code: "ACCOUNT_SUSPENDED", message: "Suspended" },
        403,
      );

      try {
        await client.getCurrentWeather(40.7, -74);
        expect.fail("Should have thrown");
      } catch (e) {
        expect(e).toBeInstanceOf(VirgaApiError);
        const err = e as VirgaApiError;
        expect(err.status).toBe(403);
        expect(err.code).toBe("ACCOUNT_SUSPENDED");
        expect(err.message).toBe("Suspended");
      }
    });
  });
});
