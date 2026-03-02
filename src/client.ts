/**
 * HTTP client for the Virga Weather API.
 */

const DEFAULT_BASE_URL = "https://api.virga.dev";

export interface VirgaClientConfig {
  apiKey: string;
  baseUrl?: string;
}

export class VirgaClient {
  private apiKey: string;
  private baseUrl: string;

  constructor(config: VirgaClientConfig) {
    this.apiKey = config.apiKey;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  }

  private async request<T>(
    method: string,
    path: string,
    options?: { params?: Record<string, string>; body?: unknown },
  ): Promise<T> {
    const url = new URL(`${this.baseUrl}${path}`);
    if (options?.params) {
      for (const [k, v] of Object.entries(options.params)) {
        if (v !== undefined && v !== "") url.searchParams.set(k, v);
      }
    }

    const res = await fetch(url.toString(), {
      method,
      headers: {
        "X-API-Key": this.apiKey,
        ...(options?.body ? { "Content-Type": "application/json" } : {}),
      },
      ...(options?.body ? { body: JSON.stringify(options.body) } : {}),
    });

    const json = (await res.json()) as T;
    if (!res.ok) {
      const err = json as unknown as { code?: string; message?: string };
      throw new VirgaApiError(
        err.message ?? `API error ${res.status}`,
        res.status,
        err.code ?? "UNKNOWN",
      );
    }
    return json;
  }

  // --- Weather ---

  async getCurrentWeather(lat: number, lon: number) {
    return this.request<WeatherResponse>("GET", "/api/v1/weather/current", {
      params: { lat: String(lat), lon: String(lon) },
    });
  }

  async getHourlyForecast(lat: number, lon: number, hours?: number) {
    return this.request<ForecastResponse>(
      "GET",
      "/api/v1/weather/forecast/hourly",
      {
        params: {
          lat: String(lat),
          lon: String(lon),
          ...(hours ? { hours: String(hours) } : {}),
        },
      },
    );
  }

  async getDailyForecast(lat: number, lon: number, days?: number) {
    return this.request<ForecastResponse>(
      "GET",
      "/api/v1/weather/forecast/daily",
      {
        params: {
          lat: String(lat),
          lon: String(lon),
          ...(days ? { days: String(days) } : {}),
        },
      },
    );
  }

  async getHistoricalWeather(lat: number, lon: number, date: string) {
    return this.request<WeatherResponse>(
      "GET",
      "/api/v1/weather/historical",
      {
        params: { lat: String(lat), lon: String(lon), date },
      },
    );
  }

  // --- Account ---

  async createAccount(name: string) {
    return this.requestNoAuth<CreateAccountResponse>("POST", "/api/v1/accounts", {
      body: { name },
    });
  }

  async getAccount() {
    return this.request<AccountResponse>("GET", "/api/v1/account");
  }

  async getUsage(options?: { start?: string; end?: string; limit?: number }) {
    const params: Record<string, string> = {};
    if (options?.start) params.start = options.start;
    if (options?.end) params.end = options.end;
    if (options?.limit) params.limit = String(options.limit);
    return this.request<UsageResponse>("GET", "/api/v1/account/usage", {
      params,
    });
  }

  // --- Keys ---

  async listApiKeys() {
    return this.request<ApiKeysResponse>("GET", "/api/v1/keys");
  }

  async createApiKey(name: string, environment?: string) {
    return this.request<CreateApiKeyResponse>("POST", "/api/v1/keys", {
      body: { name, ...(environment ? { environment } : {}) },
    });
  }

  async revokeApiKey(keyId: string) {
    return this.request<{ message: string }>("DELETE", `/api/v1/keys/${keyId}`);
  }

  // --- Terms ---

  async getTerms() {
    return this.request<TermsResponse>("GET", "/api/v1/terms");
  }

  async acceptTerms(version: string) {
    return this.request<{ message: string }>("POST", "/api/v1/terms/accept", {
      body: { version },
    });
  }

  // --- Discovery ---

  async getOpenApiSpec(): Promise<string> {
    const res = await fetch(`${this.baseUrl}/openapi.json`);
    if (!res.ok) throw new VirgaApiError(`Failed to fetch OpenAPI spec`, res.status, "FETCH_ERROR");
    return res.text();
  }

  async getDocs(): Promise<string> {
    const res = await fetch(`${this.baseUrl}/llms.txt`);
    if (!res.ok) throw new VirgaApiError(`Failed to fetch docs`, res.status, "FETCH_ERROR");
    return res.text();
  }

  // --- Billing ---

  async activateBilling() {
    return this.request<{ checkoutUrl: string }>("POST", "/api/v1/billing/activate");
  }

  async purchaseCredits(bundle: string) {
    return this.request<{ checkoutUrl: string }>("POST", "/api/v1/billing/credits", {
      body: { bundle },
    });
  }

  async getBillingStatus() {
    return this.request<BillingStatusResponse>(
      "GET",
      "/api/v1/billing/status",
    );
  }

  // --- Internal helpers ---

  private async requestNoAuth<T>(
    method: string,
    path: string,
    options?: { body?: unknown },
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const res = await fetch(url, {
      method,
      headers: {
        ...(options?.body ? { "Content-Type": "application/json" } : {}),
      },
      ...(options?.body ? { body: JSON.stringify(options.body) } : {}),
    });

    const json = (await res.json()) as T;
    if (!res.ok) {
      const err = json as unknown as { code?: string; message?: string };
      throw new VirgaApiError(
        err.message ?? `API error ${res.status}`,
        res.status,
        err.code ?? "UNKNOWN",
      );
    }
    return json;
  }
}

export class VirgaApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string,
  ) {
    super(message);
    this.name = "VirgaApiError";
  }
}

// --- Response types ---

export interface NormalizedWeather {
  temperature: {
    current: number;
    feelsLike: number;
    min: number;
    max: number;
    unit: string;
  };
  humidity: number;
  pressure: number;
  wind: {
    speed: number;
    direction: number;
    gust: number | null;
    unit: string;
  };
  precipitation: {
    probability: number | null;
    amount: number;
    unit: string;
  };
  conditions: {
    code: number;
    description: string;
    icon: string;
  };
  visibility: number;
  uv: number | null;
  clouds: number;
}

export interface WeatherMeta {
  source: string;
  upstreamTimestamp: string;
  cacheTTL: number;
  cached: boolean;
  confidence: number;
  creditsCost: number;
  creditsRemaining: number;
  environment: string;
  rateLimitRemaining: number;
  rateLimitReset: number;
}

export interface Location {
  lat: number;
  lon: number;
  name: string | null;
}

export interface WeatherResponse {
  data: NormalizedWeather;
  location: Location;
  timestamp: string;
  meta: WeatherMeta;
}

export interface ForecastResponse {
  data: NormalizedWeather[];
  location: Location;
  meta: WeatherMeta;
}

export interface AccountResponse {
  accountId: string;
  name: string;
  email?: string;
  environment: string;
  status: string;
  termsAcceptedVersion?: string;
  billingActivated: boolean;
  creditBalance: number;
  dailySpendCap: number;
  monthlySpendCap: number;
  createdAt: number;
  activeKeyCount: number;
}

export interface UsageResponse {
  usage: Array<{
    endpoint: string;
    creditsCost: number;
    timestamp: number;
    cached: boolean;
    environment: string;
  }>;
}

export interface TermsResponse {
  version: string;
  text: string;
  accepted: boolean;
  acceptedAt: number | null;
}

export interface CreateAccountResponse {
  accountId: string;
  apiKey: string;
  environment: string;
  message: string;
}

export interface ApiKeysResponse {
  keys: Array<{
    keyPrefix: string;
    name: string;
    environment: string;
    status: string;
    createdAt: number;
    lastUsedAt?: number;
  }>;
}

export interface CreateApiKeyResponse {
  apiKey: string;
  keyPrefix: string;
  environment: string;
  message: string;
}

export interface BillingStatusResponse {
  creditBalance: number;
  billingActivated: boolean;
  stripeCustomerId?: string;
  dailySpendCap: number;
  monthlySpendCap: number;
  autoTopup?: {
    enabled: boolean;
    threshold: number;
    bundle: string;
  };
}
