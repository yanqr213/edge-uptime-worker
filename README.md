# edge-uptime-worker

`edge-uptime-worker` is a lightweight Cloudflare Workers status page and uptime API for small teams, internal tools, personal SaaS projects, and open source services that need a public health surface without running a separate monitoring server.

It runs at the edge, checks the endpoints you configure, returns machine-readable JSON, renders a simple status page, and exposes an SVG badge that can be embedded in a README or docs site.

## Real Use Cases

- Publish a public status page for a small API, bot, documentation site, or webhook receiver.
- Add an uptime JSON endpoint that external monitors can poll.
- Show a live status badge in a GitHub README or developer portal.
- Track several regional or component endpoints from one Worker.
- Validate non-`200` success responses such as `204`, `304`, or any `2xx` response range.

## Features

- `GET /health` returns Worker liveness.
- `GET /status` checks all configured endpoints and returns JSON.
- `GET /` and `GET /index.html` render a responsive HTML status page.
- `GET /badge.svg` returns an embeddable SVG badge.
- Per-endpoint HTTP method, headers, and expected status matching.
- Expected status can be a single code, an array, or an inclusive range such as `"200-299"`.
- Response time is reported as `latencyMs` for every endpoint check.
- Configurable global request timeout with timeout errors surfaced in API responses.
- Node built-in test coverage with no test framework dependency.
- Cloudflare Workers configuration included through `wrangler.toml`.

## Quick Start

```bash
npm install
npm test
npm run smoke
npm run dev
```

After `npm run dev`, open the local Wrangler URL and try:

- `/health`
- `/status`
- `/`
- `/badge.svg`

## Local Development

Install dependencies:

```bash
npm install
```

Run unit tests:

```bash
npm test
```

Run the smoke check:

```bash
npm run smoke
```

Run the Worker locally:

```bash
npm run dev
```

The tests mock `fetch`, so they do not require real external services or a Cloudflare account.

## Configure Endpoints

Configure the Worker with environment variables in `wrangler.toml`:

```toml
[vars]
SERVICE_NAME = "Edge Uptime Worker"
CHECK_TIMEOUT_MS = "3000"
ENDPOINTS = '''
[
  {
    "name": "API",
    "url": "https://api.example.com/health",
    "method": "GET",
    "expectedStatus": "200-299"
  },
  {
    "name": "Docs",
    "url": "https://docs.example.com/",
    "method": "HEAD",
    "expectedStatus": [200, 304]
  }
]
'''
```

Endpoint fields:

- `name`: Display name used in JSON, HTML, and logs.
- `url`: Absolute HTTP or HTTPS URL to check.
- `method`: HTTP method, defaulting to `GET`.
- `expectedStatus`: Success criteria. Use `200`, `[200, 204]`, or `"200-299"`.
- `headers`: Optional object of request headers.

Environment variables:

- `SERVICE_NAME`: Name shown by the status page and API.
- `CHECK_TIMEOUT_MS`: Per-endpoint timeout in milliseconds. Defaults to `3000`.
- `ENDPOINTS`: JSON array of endpoint objects.

More detail is available in [docs/CONFIG.md](docs/CONFIG.md).

## Deploy to Cloudflare Workers

1. Install dependencies with `npm install`.
2. Edit `wrangler.toml` and replace the example endpoint list.
3. Confirm Wrangler is authenticated on your machine with `npx wrangler whoami`.
4. Deploy:

```bash
npm run deploy
```

After deployment, open your Worker route and verify `/health`, `/status`, `/`, and `/badge.svg`.

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for production notes and rollback guidance.

## API

### `GET /health`

Returns Worker liveness only. It does not check configured endpoints.

```json
{
  "ok": true,
  "service": "Edge Uptime Worker",
  "timestamp": "2026-06-07T00:00:00.000Z"
}
```

### `GET /status`

Checks configured endpoints and returns HTTP `200` when all are healthy, otherwise `503`.

```json
{
  "ok": true,
  "service": "Edge Uptime Worker",
  "checkedAt": "2026-06-07T00:00:00.000Z",
  "endpoints": [
    {
      "name": "API",
      "url": "https://api.example.com/health",
      "ok": true,
      "status": 204,
      "expectedStatus": "200-299",
      "latencyMs": 87
    }
  ]
}
```

Failure example:

```json
{
  "name": "API",
  "url": "https://api.example.com/health",
  "ok": false,
  "error": "timeout",
  "expectedStatus": 200,
  "latencyMs": 3004
}
```

### `GET /`

Renders the same status as HTML. The page returns HTTP `200` when all endpoints are healthy, otherwise `503`.

### `GET /badge.svg`

Returns an SVG badge. It always returns HTTP `200` so it can be embedded reliably in Markdown:

```markdown
![Status](https://status.example.com/badge.svg)
```

## Test Commands

```bash
npm test
npm run smoke
```

`npm test` covers endpoint parsing, status matching, timeout behavior, JSON responses, HTML rendering, and badge output.

`npm run smoke` executes a fast mocked end-to-end check of `/health`, `/status`, and `/`.

## Limitations

- This Worker checks endpoints when requests arrive. It is not a historical incident timeline or metrics database.
- It does not persist uptime percentages, incident notes, or SLA reports.
- All endpoints share one global timeout.
- Authenticated endpoints are supported only through static headers in configuration.
- Large endpoint lists increase response time because checks run during the incoming request.
- Cloudflare platform limits still apply, including Worker CPU time and outbound request behavior.

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## License

MIT
