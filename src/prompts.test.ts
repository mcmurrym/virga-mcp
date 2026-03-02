import { describe, it, expect, beforeEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerPrompts } from "./prompts.js";

describe("registerPrompts", () => {
  let server: McpServer;

  beforeEach(() => {
    server = new McpServer({ name: "test", version: "0.0.1" });
  });

  function getPromptCallback(name: string) {
    const prompts = (server as any)._registeredPrompts;
    return prompts[name]?.callback;
  }

  it("registers all expected prompts", () => {
    registerPrompts(server);

    const prompts = (server as any)._registeredPrompts;
    const names = Object.keys(prompts);

    expect(names).toContain("setup_weather_account");
    expect(names).toContain("check_weather");
    expect(names).toContain("weather_forecast");
    expect(names.length).toBe(3);
  });

  it("setup_weather_account returns onboarding instructions", async () => {
    registerPrompts(server);

    const callback = getPromptCallback("setup_weather_account");
    const result = await callback({});

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0].role).toBe("user");
    const text = result.messages[0].content.text;
    expect(text).toContain("POST /api/v1/accounts");
    expect(text).toContain("terms");
    expect(text).toContain("billing");
    expect(text).toContain("production API key");
  });

  it("check_weather includes location in prompt", async () => {
    registerPrompts(server);

    const callback = getPromptCallback("check_weather");
    const result = await callback({ location: "Tokyo" });

    const text = result.messages[0].content.text;
    expect(text).toContain("Tokyo");
    expect(text).toContain("search_location");
    expect(text).toContain("get_current_weather");
  });

  it("weather_forecast defaults to daily", async () => {
    registerPrompts(server);

    const callback = getPromptCallback("weather_forecast");
    const result = await callback({ location: "Paris" });

    const text = result.messages[0].content.text;
    expect(text).toContain("daily");
    expect(text).toContain("Paris");
    expect(text).toContain("get_daily_forecast");
  });

  it("weather_forecast respects hourly type", async () => {
    registerPrompts(server);

    const callback = getPromptCallback("weather_forecast");
    const result = await callback({ location: "London", type: "hourly" });

    const text = result.messages[0].content.text;
    expect(text).toContain("hourly");
    expect(text).toContain("get_hourly_forecast");
  });
});
