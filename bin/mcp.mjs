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
const SERVER_VERSION = "2.1.2";
const APIFY_MCP_URL =
  process.env.MCP_ENDPOINT_OVERRIDE ||
  "https://spiky-closet--workday-jobs-scraper.apify.actor/mcp";
const APIFY_URL = "https://apify.com/spiky_closet/workday-jobs-scraper";
const FETCH_TIMEOUT_MS = 65000;

const RO_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

// Verified against oci-api-gateway/openapi/workday.openapi-3.0.3.json.
const JOB_POSTING_SCHEMA = {
  type: "object",
  properties: {
    recordType: { type: "string" },
    status: { type: "string" },
    jobId: { type: "string" },
    nativeId: { type: "string" },
    requisitionId: { type: "string" },
    jobFingerprint: { type: "string" },
    ats: { type: "string" },
    fallbackAts: { type: "boolean" },
    companySlug: { type: "string" },
    companyName: { type: "string" },
    companyDomain: { type: "string" },
    companyIndustry: { type: "string" },
    companyTicker: { type: "string" },
    companyExchange: { type: "string" },
    companyEmployeeCount: { type: "integer" },
    companyRevenueUsd: { type: "integer" },
    companyHqCountry: { type: "string" },
    companyIsPublic: { type: "boolean" },
    companyYcBatch: { type: "string" },
    companyLinkedInUrl: { type: "string" },
    companyWebsite: { type: "string" },
    title: { type: "string" },
    department: { type: "string" },
    departments: { type: "array", items: { type: "string" } },
    normalizedDepartment: { type: "string" },
    location: { type: "string" },
    locations: { type: "array", items: { type: "string" } },
    locationsText: { type: "string" },
    countryCode: { type: "string" },
    region: { type: "string" },
    workplaceType: { type: "string" },
    isRemote: { type: "boolean" },
    employmentType: { type: "string" },
    seniority: { type: "string" },
    salaryMin: { type: "number" },
    salaryMax: { type: "number" },
    hourlyMin: { type: "number" },
    hourlyMax: { type: "number" },
    salaryCurrency: { type: "string" },
    salaryPeriod: { type: "string" },
    salaryAnnualMinUsd: { type: "number" },
    salaryAnnualMaxUsd: { type: "number" },
    salaryRaw: { type: "string" },
    hasEquity: { type: "boolean" },
    visaSponsorship: { type: "string" },
    educationRequirement: { type: "string" },
    yearsExperienceMin: { type: "integer" },
    yearsExperienceMax: { type: "integer" },
    benefitsSignals: { type: "array", items: { type: "string" } },
    techStack: { type: "array", items: { type: "string" } },
    techCategories: { type: "object" },
    jobUrl: { type: "string" },
    applyUrl: { type: "string" },
    publishedAt: { type: "string" },
    updatedAt: { type: "string" },
    postedDaysAgo: { type: "integer" },
    freshnessStatus: { type: "string" },
    descriptionSnippet: { type: "string" },
    descriptionText: { type: "string" },
    servedFromIndex: { type: "boolean" },
    indexReadAt: { type: "string" },
    scrapedAt: { type: "string" },
  },
};

const SUMMARY_SCHEMA = {
  type: "object",
  properties: {
    recordType: { type: "string" },
    companyName: { type: "string" },
    companyDomain: { type: "string" },
    companySlug: { type: "string" },
    ats: { type: "string" },
    boardUrl: { type: "string" },
    status: { type: "string" },
    error: { type: "string" },
    totalOpenJobs: { type: "integer" },
    boardTotalJobs: { type: "integer" },
    isTruncated: { type: "boolean" },
    matchedJobs: { type: "integer" },
    freshJobs7d: { type: "integer" },
    freshJobs30d: { type: "integer" },
    remoteJobs: { type: "integer" },
    hybridJobs: { type: "integer" },
    onsiteJobs: { type: "integer" },
    unknownJobs: { type: "integer" },
    remoteSharePct: { type: "number" },
    departmentCounts: { type: "object" },
    seniorityCounts: { type: "object" },
    topTechStack: { type: "array", items: { type: "object" } },
    topTechNames: { type: "string" },
    topLocations: { type: "array", items: { type: "object" } },
    jobsWithSalary: { type: "integer" },
    salaryCoveragePct: { type: "number" },
    jobsWithEquity: { type: "integer" },
    medianSalaryMidUsd: { type: ["number", "null"] },
    minSalaryUsd: { type: ["number", "null"] },
    maxSalaryUsd: { type: ["number", "null"] },
    isHiringAi: { type: "boolean" },
    isHiringSales: { type: "boolean" },
    isHiringSecurity: { type: "boolean" },
    isHiringLeadership: { type: "boolean" },
    hiringSignals: { type: "array", items: { type: "string" } },
    regionCounts: { type: "object" },
    companyIndustry: { type: "string" },
    companyTicker: { type: "string" },
    companyExchange: { type: "string" },
    companyEmployeeCount: { type: "integer" },
    companyRevenueUsd: { type: "integer" },
    companyIsPublic: { type: "boolean" },
    companyYcBatch: { type: "string" },
    companyLinkedInUrl: { type: "string" },
    newestJobAt: { type: "string" },
    newestJobDaysAgo: { type: "integer" },
    hiringActivityStatus: { type: "string" },
    scrapedAt: { type: "string" },
  },
};

const TOOLS = [
  {
    name: "search_workday_jobs",
    title: "Search Workday Enterprise Jobs (Direct & Global Index)",
    description:
      "Search live Workday enterprise job postings by company name, domain, Workday URL (myworkdayjobs.com + myworkdaysite.com), or globally across 2,687 live Workday portals (1,472 employers, 372K+ jobs) via searchAllCompanies=true. Includes keyless Cross-ATS fallback for Oracle Cloud HCM, Eightfold, and 12 additional ATS platforms. Returns exact startDate, expanded multi-locations, normalized USD salaries, 135+ JD tech tags, visa sponsorship, and SEC/Wikidata company metadata. Use search_workday_jobs when you need individual enterprise job postings (direct or global). Use resolve_workday_company instead when you only need a company's live Workday, Oracle Cloud HCM, or Eightfold portals and SEC/Wikidata metadata. Use get_workday_hiring_signals instead when you want 1-row-per-company hiring velocity, median USD pay, and tech stack summaries for 1-50 employers. Defaults: searchAllCompanies=false, allCompanySites=false, maxItems=25 (no cursor pagination). Requires APIFY_TOKEN at call time. Pricing: $0.09/1K jobs ($0.06/1K Gold+), $0.15/1K summaries ($0.10/1K Gold+), $0 start fee, 1-job minimum, $0 for filtered-out and closed_job rows ($5/mo free Apify credit covers 55,500+ jobs/mo). Returns MCP isError=true if APIFY_TOKEN is missing, tool name is unknown, or upstream returns HTTP errors/timeouts.",
    annotations: {
      title: "Search Workday Enterprise Jobs (Direct & Global Index)",
      ...RO_ANNOTATIONS,
    },
    inputSchema: {
      type: "object",
      properties: {
        companies: { type: "array", items: { type: "string" }, description: "Company names, domains, or Workday/Oracle/Eightfold URLs (e.g. ['NVIDIA', 'Salesforce', 'Walmart', 'Wells Fargo', 'Microsoft', 'Goldman Sachs'])." },
        searchAllCompanies: { type: "boolean", default: false, description: "Search globally across all 372K+ live Workday jobs (1,472 employers) without specifying company names." },
        allCompanySites: { type: "boolean", default: false, description: "Crawl secondary Workday portals per employer (e.g. Salesforce + Slack + Futureforce)." },
        titleKeywords: { type: "array", items: { type: "string" }, description: "Keywords matched against job title." },
        keywords: { type: "array", items: { type: "string" }, description: "General search keywords." },
        excludeKeywords: { type: "array", items: { type: "string" }, description: "Keywords to exclude." },
        locations: { type: "array", items: { type: "string" }, description: "Deterministic geo filter (US, UK, Canada, Germany, EMEA, APAC, DACH, New York, London, Santa Clara)." },
        remoteOnly: { type: "boolean", default: false, description: "Return only remote roles." },
        workplaceTypes: { type: "array", items: { type: "string" }, description: "Workplace type filters." },
        employmentTypes: { type: "array", items: { type: "string" }, description: "Employment types: full_time, part_time, intern, contract." },
        seniorities: { type: "array", items: { type: "string" }, description: "Seniorities: intern, entry, mid, senior, staff_principal, manager, director, vp, c_level." },
        departments: { type: "array", items: { type: "string" }, description: "Departments: engineering, data_ai, product, sales, security, finance, etc." },
        minSalaryUsd: { type: "integer", default: 0, description: "Minimum annualized USD salary filter." },
        mustMentionTech: { type: "array", items: { type: "string" }, description: "Required tech stack signals." },
        visaSponsorshipOnly: { type: "boolean", default: false, description: "Return only roles indicating visa sponsorship." },
        postedWithinDays: { type: "integer", default: 0, description: "Filter to jobs posted within this many days (0 = no limit)." },
        postedAfter: { type: "string", description: "Filter jobs posted after this ISO date." },
        companyIndustry: { type: "array", items: { type: "string" }, description: "Industry filters." },
        minEmployees: { type: "integer", default: 0, description: "Minimum employee count." },
        maxEmployees: { type: "integer", default: 0, description: "Maximum employee count." },
        publicOnly: { type: "boolean", default: false, description: "Return only publicly traded companies." },
        includeDescription: { type: "boolean", description: "Include full job descriptions when available." },
        maxItems: { type: "integer", default: 25, minimum: 1, description: "Maximum items to return (no cursor pagination)." },
      },
    },
    outputSchema: {
      type: "object",
      properties: {
        count: { type: "integer" },
        items: { type: "array", items: JOB_POSTING_SCHEMA },
      },
    },
  },
  {
    name: "resolve_workday_company",
    title: "Resolve Workday Company Boards & Metadata",
    description:
      "Resolve one company name, domain, or URL to its live-verified Workday career portals (including wd504 and myworkdaysite.com), Oracle Cloud HCM or Eightfold portals, live open job count, and SEC EDGAR + Wikidata company metadata (ticker, exchange, industry, revenue, employee count). Use resolve_workday_company when you need to confirm a company's career portal host/tenant/site or firmographics before pulling roles. Use search_workday_jobs instead to fetch actual job postings. Use get_workday_hiring_signals instead for hiring velocity, median USD pay, remote share, and top tech stack summaries. No pagination (single-company lookup). Requires APIFY_TOKEN at call time. Pricing: $0 start fee (user pays Apify compute / standard actor pricing). Returns MCP isError=true if APIFY_TOKEN is missing or upstream fails.",
    annotations: {
      title: "Resolve Workday Company Boards & Metadata",
      ...RO_ANNOTATIONS,
    },
    inputSchema: {
      type: "object",
      properties: {
        company: { type: "string", description: "Company name, domain, or URL (e.g. 'NVIDIA', 'Walmart', 'Wells Fargo', 'salesforce.com')." },
      },
      required: ["company"],
    },
    outputSchema: {
      type: "object",
      properties: {
        input: { type: "string" },
        companyName: { type: "string" },
        companyDomain: { type: "string" },
        platform: { type: "string" },
        slug: { type: "string" },
        boardUrl: { type: "string" },
        apiUrl: { type: "string" },
        workdayHost: { type: "string" },
        workdayTenant: { type: "string" },
        workdaySite: { type: "string" },
        workdayIsSite: { type: "boolean" },
        companyIndustry: { type: "string" },
        companyTicker: { type: "string" },
        companyExchange: { type: "string" },
        companyEmployeeCount: { type: "integer" },
        companyRevenueUsd: { type: "integer" },
        companyHqCountry: { type: "string" },
        companyIsPublic: { type: "boolean" },
        companyYcBatch: { type: "string" },
        companyLinkedInUrl: { type: "string" },
        companyWebsite: { type: "string" },
        customJobsPageUrl: { type: "string" },
        companyDescription: { type: "string" },
        detectedVia: { type: "string" },
        jobCountHint: { type: "integer" },
        boardTotalJobs: { type: "integer" },
        detected: { type: "boolean" },
        latencyMs: { type: "integer" },
        error: { type: "string" },
      },
    },
  },
  {
    name: "get_workday_hiring_signals",
    title: "Get Workday Enterprise Hiring Signals",
    description:
      "Generate 1-row-per-company enterprise hiring-signal summaries for 1-50 Workday employers specified in companies: live open role counts, fresh 7d/30d velocity, remote share %, median USD salary, top JD tech stack, department and seniority breakdowns, and SEC/Wikidata company metadata. Use get_workday_hiring_signals when you want aggregated employer-level metrics. Use search_workday_jobs instead when you need individual job postings or global index search across all 1,472 employers. Use resolve_workday_company instead when you only need a single company's portal metadata. Defaults: remoteOnly=false, minSalaryUsd=0, postedWithinDays=0 (no cursor pagination). Requires APIFY_TOKEN at call time. Pricing: $0.15/1K summaries ($0.10/1K Gold+), $0 start fee. Returns MCP isError=true if APIFY_TOKEN is missing or upstream fails.",
    annotations: {
      title: "Get Workday Enterprise Hiring Signals",
      ...RO_ANNOTATIONS,
    },
    inputSchema: {
      type: "object",
      properties: {
        companies: { type: "array", items: { type: "string" }, description: "1-50 company names, domains, or Workday/Oracle/Eightfold URLs." },
        titleKeywords: { type: "array", items: { type: "string" }, description: "Keywords matched against job title." },
        keywords: { type: "array", items: { type: "string" }, description: "General search keywords." },
        locations: { type: "array", items: { type: "string" }, description: "Location filters." },
        remoteOnly: { type: "boolean", default: false, description: "Filter to remote roles only." },
        minSalaryUsd: { type: "integer", default: 0, description: "Minimum annualized USD salary filter." },
        mustMentionTech: { type: "array", items: { type: "string" }, description: "Required tech stack signals." },
        postedWithinDays: { type: "integer", default: 0, description: "Filter to jobs posted within this many days (0 = no limit)." },
      },
    },
    outputSchema: {
      type: "object",
      properties: {
        count: { type: "integer" },
        summaries: { type: "array", items: SUMMARY_SCHEMA },
      },
    },
  },
];

function ensureStructuredContent(obj) {
  const res = obj?.result;
  if (!res || res.isError || res.structuredContent !== undefined || !Array.isArray(res.content)) {
    return obj;
  }
  const txt = res.content.find((c) => c?.type === "text" && typeof c.text === "string")?.text;
  if (!txt) return obj;
  try {
    const parsed = JSON.parse(txt);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      res.structuredContent = parsed;
    }
  } catch {}
  return obj;
}

function writeMsg(msg) {
  process.stdout.write(JSON.stringify(ensureStructuredContent(msg)) + "\n");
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
    const requested = typeof params?.protocolVersion === "string" ? params.protocolVersion : "2025-03-26";
    const protocolVersion = requested === "2025-06-18" ? "2025-06-18" : "2025-03-26";
    return writeMsg({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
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

  // Always answer tools/list locally so inspectors pass with placeholder tokens and receive full schemas.
  if (method === "tools/list") {
    if (!hasId) return;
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
