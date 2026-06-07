# Deployment

This project deploys as a standard Cloudflare Worker through Wrangler.

## Prerequisites

- Node.js 20 or newer.
- A Cloudflare account with Workers enabled.
- Wrangler authentication on your machine.

Check Wrangler authentication:

```bash
npx wrangler whoami
```

## Prepare Configuration

Edit `wrangler.toml`:

```toml
name = "edge-uptime-worker"
main = "src/index.js"
compatibility_date = "2026-06-07"
```

Then replace the `[vars]` block with your service name, timeout, and endpoints.

Keep secrets out of source control. Use Cloudflare secrets or CI-provided environment variables for sensitive values.

## Local Verification

Run tests:

```bash
npm test
```

Run the smoke check:

```bash
npm run smoke
```

Run locally through Wrangler:

```bash
npm run dev
```

Verify these routes:

- `/health`
- `/status`
- `/`
- `/badge.svg`

## Deploy

```bash
npm run deploy
```

Wrangler prints the deployed Worker URL after a successful deploy.

## Post-Deploy Checks

Replace `https://status.example.com` with your deployed URL:

```bash
curl -i https://status.example.com/health
curl -i https://status.example.com/status
curl -i https://status.example.com/badge.svg
```

The `/status` and `/` routes return `503` if any configured endpoint is down. That is intentional and useful for external monitors.

The `/badge.svg` route always returns `200` so Markdown renderers can display the badge even when a service is down.

## Rollback

Use Wrangler's deployment history in the Cloudflare dashboard or redeploy a known-good commit:

```bash
npm install
npm test
npm run deploy
```

## Production Notes

- Start with a small endpoint list. Each incoming `/status`, `/`, or `/badge.svg` request performs live checks.
- Prefer `HEAD` for static sites and docs pages when the origin supports it.
- Use `"200-299"` when any successful response in the `2xx` family should count as healthy.
- Put a CDN or external uptime monitor in front of `/status` if you need independent alerting.
- Consider adding persistent storage later if you need incident history or uptime percentages.
