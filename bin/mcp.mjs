#!/usr/bin/env node
/**
 * Workday Jobs Scraper & Global Careers MCP Server (Zero-Dependency Node.js 18+ stdio Bridge)
 *
 * Run locally via:
 *   npx -y workday-jobs-scraper-mcp
 *
 * Authentication:
 *   - APIFY_TOKEN (Apify Standby Streamable HTTP MCP backend — free Apify accounts include $5/mo credit)
 */
import readline from "node:readline";

const SERVER_NAME = "workday-jobs-scraper-mcp";
const SERVER_VERSION = "2.1.0";
const APIFY_MCP_URL =
  process.env.MCP_ENDPOINT_OVERRIDE ||
  "https://spiky-closet--workday-jobs-scraper.apify.actor/mcp";
const APIFY_URL = "https://apify.com/spiky_closet/workday-jobs-scraper";
const FETCH_TIMEOUT_MS = 65000;

const TOOLS = [
  {
    name: "search_workday_jobs",
    description:
      "Search live Workday enterprise job postings by company name, domain, Workday URL (myworkdayjobs.com + myworkdaysite.com), or globally across 2,687 live Workday portals (1,471 employers, 371K+ jobs) via searchAllCompanies=true. Includes keyless Cross-ATS fallback for Oracle Cloud HCM, Eightfold, and 12 additional ATS platforms. Returns exact startDate, expanded multi-locations, normalized USD salaries, 135+ JD tech tags, visa sponsorship, and SEC/Wikidata company metadata.",
    annotations: {
      title: "Search Workday Enterprise Jobs (Direct & Global Index)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      properties: {
        companies: { type: "array", items: { type: "string" }, description: "Company names, domains, or Workday/Oracle/Eightfold URLs (e.g. ['NVIDIA', 'Salesforce', 'Walmart', 'Wells Fargo', 'Microsoft', 'Goldman Sachs'])." },
        searchAllCompanies: { type: "boolean", default: false, description: "Search globally across all 371K+ live Workday jobs (1,471 employers) without specifying company names." },
        allCompanySites: { type: "boolean", default: false, description: "Crawl secondary Workday portals per employer (e.g. Salesforce + Slack + Futureforce)." },
        titleKeywords: { type: "array", items: { type: "string" } },
        keywords: { type: "array", items: { type: "string" } },
        excludeKeywords: { type: "array", items: { type: "string" } },
        locations: { type: "array", items: { type: "string" }, description: "Deterministic geo filter (US, UK, Canada, Germany, EMEA, APAC, DACH, New York, London, Santa Clara)." },
        remoteOnly: { type: "boolean", default: false },
        workplaceTypes: { type: "array", items: { type: "string" } },
        employmentTypes: { type: "array", items: { type: "string" }, description: "full_time, part_time, intern, contract." },
        seniorities: { type: "array", items: { type: "string" }, description: "intern, entry, mid, senior, staff_principal, manager, director, vp, c_level." },
        departments: { type: "array", items: { type: "string" }, description: "engineering, data_ai, product, sales, security, finance, etc." },
        minSalaryUsd: { type: "integer", default: 0 },
        mustMentionTech: { type: "array", items: { type: "string" } },
        visaSponsorshipOnly: { type: "boolean", default: false },
        postedWithinDays: { type: "integer", default: 0 },
        postedAfter: { type: "string" },
        companyIndustry: { type: "array", items: { type: "string" } },
        minEmployees: { type: "integer", default: 0 },
        maxEmployees: { type: "integer", default: 0 },
        publicOnly: { type: "boolean", default: false },
        includeDescription: { type: "boolean" },
        maxItems: { type: "integer", default: 25 },
      },
    },
  },
  {
    name: "resolve_workday_company",
    description:
      "Resolve any company name, domain, or URL to all of its live-verified Workday career portals (1:N multi-site including wd504 & myworkdaysite.com), Oracle Cloud HCM or Eightfold portals, live open job count, and SEC EDGAR + Wikidata company metadata (ticker, exchange, SIC industry, revenue, employee count).",
    annotations: {
      title: "Resolve Workday Company Boards & Metadata",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      properties: {
        company: { type: "string", description: "Company name, domain, or URL (e.g. 'NVIDIA', 'Walmart', 'Wells Fargo', 'salesforce.com')." },
      },
      required: ["company"],
    },
  },
  {
    name: "get_workday_hiring_signals",
    description:
      "Generate 1-row-per-company enterprise hiring-signal summaries for 1-50 Workday employers: live open role counts, fresh 7d/30d velocity, remote share %, median USD salary, top JD tech stack, department & seniority breakdowns, and SEC/Wikidata company metadata.",
    annotations: {
      title: "Get Workday Enterprise Hiring Signals",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      properties: {
        companies: { type: "array", items: { type: "string" } },
        titleKeywords: { type: "array", items: { type: "string" } },
        keywords: { type: "array", items: { type: "string" } },
        locations: { type: "array", items: { type: "string" } },
        remoteOnly: { type: "boolean", default: false },
        minSalaryUsd: { type: "integer", default: 0 },
        mustMentionTech: { type: "array", items: { type: "string" } },
        postedWithinDays: { type: "integer", default: 0 },
      },
    },
  },
];

function writeMsg(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

async function proxyApifyMcp(payload, token) {
  const res = await fetch(APIFY_MCP_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Apify MCP HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("text/event-stream")) {
    const lines = text.split(/\r?\n/).filter((l) => l.startsWith("data:"));
    for (let i = lines.length - 1; i >= 0; i--) {
      const raw = lines[i].slice(5).trim();
      if (raw && raw !== "[DONE]") {
        try {
          return JSON.parse(raw);
        } catch {}
      }
    }
    throw new Error("Empty SSE response from Apify MCP endpoint");
  }
  return JSON.parse(text);
}

async function handleRequest(msg) {
  const { id, method, params } = msg;
  const hasId = id !== undefined && id !== null;

  if (method === "initialize") {
    if (!hasId) return;
    return writeMsg({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: params?.protocolVersion || "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
      },
    });
  }

  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return;
  }

  if (method === "ping") {
    if (!hasId) return;
    return writeMsg({ jsonrpc: "2.0", id, result: {} });
  }

  if (method === "tools/list") {
    if (!hasId) return;
    const apifyToken = process.env.APIFY_TOKEN;
    if (apifyToken) {
      try {
        const remote = await proxyApifyMcp(
          { jsonrpc: "2.0", id, method: "tools/list", params: params || {} },
          apifyToken
        );
        if (remote?.result?.tools) {
          return writeMsg({ jsonrpc: "2.0", id, result: remote.result });
        }
      } catch (err) {
        process.stderr.write(`[mcp] fallback to local schema: ${err.message}\n`);
      }
    }
    return writeMsg({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
  }

  if (method === "tools/call") {
    if (!hasId) return;
    const toolName = params?.name;
    const apifyToken = process.env.APIFY_TOKEN;
    if (!TOOLS.some((t) => t.name === toolName)) {
      return writeMsg({
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [{ type: "text", text: `Unknown tool: ${toolName}. Available tools: ${TOOLS.map((t) => t.name).join(", ")}` }],
        },
      });
    }
    if (!apifyToken) {
      return writeMsg({
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [{
            type: "text",
            text: `Set APIFY_TOKEN to call live Workday Jobs Scraper tools (${APIFY_URL}). Free Apify accounts include $5/month credit (up to 5,000 jobs/month free with $0 start fee).`,
          }],
        },
      });
    }
    try {
      const remote = await proxyApifyMcp(
        { jsonrpc: "2.0", id, method: "tools/call", params },
        apifyToken
      );
      if (remote?.result !== undefined) {
        return writeMsg({ jsonrpc: "2.0", id, result: remote.result });
      }
      if (remote?.error !== undefined) {
        return writeMsg({ jsonrpc: "2.0", id, error: remote.error });
      }
      return writeMsg({
        jsonrpc: "2.0",
        id,
        result: { isError: true, content: [{ type: "text", text: "Unexpected empty MCP response" }] },
      });
    } catch (err) {
      return writeMsg({
        jsonrpc: "2.0",
        id,
        result: { isError: true, content: [{ type: "text", text: `Error calling ${toolName}: ${err.message}` }] },
      });
    }
  }

  if (hasId) {
    writeMsg({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const msg = JSON.parse(trimmed);
    handleRequest(msg).catch((err) => {
      process.stderr.write(`[mcp] unhandled error: ${err.message}\n`);
    });
  } catch (err) {
    process.stderr.write(`[mcp] invalid JSON: ${err.message}\n`);
  }
});
