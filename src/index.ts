#!/usr/bin/env node

/**
 * Virga Weather MCP Server
 *
 * Exposes the Virga Weather API as MCP tools and resources for LLM clients
 * like Claude Code, Codex, Gemini CLI, Claude Desktop, Cursor, Windsurf, OpenCode, and Xcode.
 *
 * Usage:
 *   npx @virga-mcp/server --api-key sk_virga_prod_xxx
 *   VIRGA_API_KEY=sk_virga_prod_xxx npx @virga-mcp/server
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { VirgaClient } from "./client.js";
import { registerTools } from "./tools.js";
import { registerResources } from "./resources.js";
import { registerPrompts } from "./prompts.js";

function parseArgs(argv: string[]): { apiKey?: string; baseUrl?: string } {
  const result: { apiKey?: string; baseUrl?: string } = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--api-key" && argv[i + 1]) {
      result.apiKey = argv[++i];
    } else if (argv[i] === "--base-url" && argv[i + 1]) {
      result.baseUrl = argv[++i];
    } else if (argv[i] === "--help" || argv[i] === "-h") {
      printUsage();
      process.exit(0);
    } else if (argv[i] === "--version" || argv[i] === "-v") {
      console.error("@virga-mcp/server v0.1.0");
      process.exit(0);
    }
  }
  return result;
}

function printUsage(): void {
  console.error(`Virga Weather MCP Server

Usage:
  virga-mcp --api-key <key>
  VIRGA_API_KEY=<key> virga-mcp

Options:
  --api-key <key>   Virga API key (or set VIRGA_API_KEY env var)
  --base-url <url>  API base URL (default: https://api.virga.dev)
  --help, -h        Show this help message
  --version, -v     Show version

Quick Setup:

  Claude Code:
    claude mcp add --transport stdio --env VIRGA_API_KEY=sk_virga_prod_xxx virga-weather -- npx -y @virga-mcp/server

  Codex CLI:
    codex mcp add virga-weather --env VIRGA_API_KEY=sk_virga_prod_xxx -- npx -y @virga-mcp/server

  Gemini CLI:
    gemini mcp add virga-weather -- npx -y @virga-mcp/server --api-key sk_virga_prod_xxx

  Cursor / Windsurf / Claude Desktop / OpenCode / Xcode:
    See README for JSON configuration examples
`);
}

/**
 * Sandbox server for Smithery capability scanning (no real credentials needed).
 */
export function createSandboxServer(): McpServer {
  const client = new VirgaClient({ apiKey: "sandbox", baseUrl: "https://api.virga.dev" });
  const server = new McpServer({ name: "virga-weather", version: "0.1.1" });
  registerTools(server, client);
  registerResources(server, client);
  registerPrompts(server);
  return server;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const apiKey = args.apiKey ?? process.env.VIRGA_API_KEY;

  if (!apiKey) {
    console.error(
      "Warning: No API key provided. Server will start but API calls will fail.",
    );
    console.error(
      "Set VIRGA_API_KEY or use --api-key <key> to enable API access.",
    );
  }

  const client = new VirgaClient({
    apiKey: apiKey ?? "",
    baseUrl: args.baseUrl ?? process.env.VIRGA_BASE_URL,
  });

  const server = new McpServer({
    name: "virga-weather",
    version: "0.1.0",
  });

  registerTools(server, client);
  registerResources(server, client);
  registerPrompts(server);

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Virga Weather MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
