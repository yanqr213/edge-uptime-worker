# Configuration

`edge-uptime-worker` is configured through Cloudflare Workers environment variables. For local development and simple deployments, define them in `wrangler.toml`.

## Variables

### `SERVICE_NAME`

Display name for JSON responses, the HTML page, and the SVG badge.

```toml
SERVICE_NAME = "Acme API Status"
```

### `CHECK_TIMEOUT_MS`

Per-endpoint timeout in milliseconds. The default is `3000`.

```toml
CHECK_TIMEOUT_MS = "3000"
```

Use a timeout that is short enough for status-page visitors but long enough for your slowest expected dependency. For most public status pages, `2000` to `5000` ms is a practical range.

### `ENDPOINTS`

JSON array of endpoint checks.

```toml
ENDPOINTS = '''
[
  {
    "name": "API",
    "url": "https://api.example.com/health",
    "method": "GET",
    "expectedStatus": "200-299",
    "headers": {
      "accept": "application/json"
    }
  }
]
'''
```

## Endpoint Fields

| Field | Required | Default | Description |
| --- | --- | --- | --- |
| `name` | No | `url` | Human-readable endpoint name. |
| `url` | Yes | none | Absolute HTTP or HTTPS URL to check. |
| `method` | No | `GET` | Request method such as `GET`, `HEAD`, or `POST`. |
| `expectedStatus` | No | `200` | Success status rule. |
| `headers` | No | `{}` | Static request headers. |

## Expected Status Rules

Use a single status code when an endpoint has exactly one healthy response:

```json
{ "expectedStatus": 204 }
```

Use an array when several specific responses are healthy:

```json
{ "expectedStatus": [200, 204, 304] }
```

Use an inclusive range for broad classes such as all `2xx` responses:

```json
{ "expectedStatus": "200-299" }
```

Invalid status codes, empty arrays, and descending ranges throw configuration errors.

## Authenticated Checks

Static headers can be used for simple authenticated health checks:

```json
{
  "name": "Private API",
  "url": "https://api.example.com/internal/health",
  "headers": {
    "authorization": "Bearer replace-me"
  }
}
```

For sensitive production secrets, prefer Cloudflare secret bindings or deployment-time variable injection instead of committing secrets into `wrangler.toml`.

## Configuration Validation

Run tests after changing configuration examples or parsing logic:

```bash
npm test
```

Run a fast mocked request flow:

```bash
npm run smoke
```
