# Contributing

Thanks for helping improve `edge-uptime-worker`.

## Development Setup

```bash
npm install
npm test
npm run smoke
```

Use `npm run dev` when you want to test the Worker through Wrangler locally.

## Pull Request Checklist

- Keep changes focused on the Worker, documentation, tests, or deployment configuration.
- Add or update tests for behavior changes.
- Update `README.md` or `docs/` when configuration, routes, or deployment behavior changes.
- Run `npm test` before opening a pull request.
- Run `npm run smoke` for a quick end-to-end check.

## Coding Style

- Use plain JavaScript modules.
- Keep Worker responses stable and easy for external monitors to parse.
- Avoid adding runtime dependencies unless they clearly reduce operational risk.
- Prefer explicit validation errors for invalid configuration.

## Security

- Do not commit API tokens, Cloudflare credentials, or private endpoint secrets.
- Use Cloudflare secrets or CI environment variables for sensitive values.
- Report security-sensitive issues privately when possible.

## Release Notes

Update `CHANGELOG.md` for user-visible behavior changes, new routes, configuration changes, and fixes.
