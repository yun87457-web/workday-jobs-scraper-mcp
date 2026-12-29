# n8n-nodes-rolesignal-workday-jobs

n8n community node for detecting Workday career boards, querying normalized enterprise jobs with USD salaries, and screening hiring signals via RapidAPI.

This is an n8n community node with native AI Agent tool support (`usableAsTool: true`) powered by RapidAPI.

## Installation

### n8n Cloud / Verified Community Nodes

Search for **Workday Enterprise Jobs (RoleSignal)** in the n8n nodes panel and click **Install**.

### Self-Hosted n8n

Go to **Settings → Community Nodes → Install** and enter `n8n-nodes-rolesignal-workday-jobs`.

## Credentials

1. Subscribe to [Workday Enterprise Jobs (RoleSignal) on RapidAPI](https://rapidapi.com/HYunLe/api/workday-jobs-scraper-global-careers-api) (a free trial plan is available).
2. Copy your RapidAPI key from the RapidAPI dashboard.
3. In n8n, create a **Workday Enterprise Jobs (RoleSignal) API** credential and paste your RapidAPI key.
4. Click **Save** — n8n verifies the key automatically against the live endpoint.

## Operations

| Operation | Endpoint | Description |
| :--- | :--- | :--- |
| **Detect Company Board** | `GET /detect` | Resolve a company domain or name to its workday board slug |
| **Screen Companies** | `POST /screen` | Batch summarize open roles across up to 10 workday companies |
| **Search Jobs** | `POST /jobs` | Fetch normalized workday jobs with salary, remote, and tech filters |

## Worked Examples

### Example 1: Detect Company Board (`nvidia.com`)

Live API response (trimmed):

```json
{
  "input": "nvidia.com",
  "companyName": "NVIDIA",
  "companyDomain": "nvidia.com",
  "platform": "workday",
  "slug": "nvidia",
  "boardUrl": "https://nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite",
  "apiUrl": "https://nvidia.wd5.myworkdayjobs.com/wday/cxs/nvidia/NVIDIAExternalCareerSite/jobs",
  "workdayHost": "nvidia.wd5.myworkdayjobs.com",
  "workdayTenant": "nvidia",
  "workdaySite": "NVIDIAExternalCareerSite",
  "companyIndustry": "Semiconductors & Related Devices",
  "companyTicker": "NVDA"
}
```

### Example 2: Search Jobs (`nvidia.com`)

Live API response (trimmed):

```json
{
  "count": 2,
  "items": [
    {
      "recordType": "job",
      "jobId": "workday:nvidia:JR2019129",
      "nativeId": "JR2019129",
      "requisitionId": "JR2019129",
      "jobFingerprint": "4bf6f19aac76b8d0",
      "ats": "workday",
      "companySlug": "nvidia",
      "companyName": "NVIDIA",
      "companyDomain": "nvidia.com",
      "companyIndustry": "Semiconductors & Related Devices"
    }
  ]
}
```

Use n8n's **Split Out** node to iterate over individual records in `items`, `jobs`, `ads`, or `summaries`.

## Error Handling

- `401` / `403`: Verify your RapidAPI key and active subscription to Workday Enterprise Jobs (RoleSignal).
- `429`: RapidAPI rate limit or monthly quota reached. Wait briefly or upgrade your plan.
- Enable **Continue On Fail** in node settings to emit `{ "error": "..." }` instead of halting the workflow.

## AI Agent Support

`usableAsTool: true` is enabled so n8n AI Agent nodes can call this node directly as a tool.

## Compatibility

- n8n Nodes API Version: `1` (`strict: true`)
- Node Name: `workdayJobs` (`Workday Enterprise Jobs (RoleSignal)`)
- Credential Name: `workdayJobsApi` (`Workday Enterprise Jobs (RoleSignal) API`)
- Source Repository: [yun87457-web/workday-jobs-scraper-mcp](https://github.com/yun87457-web/workday-jobs-scraper-mcp)

## License

MIT
