# Changelog

All notable changes to this project are documented here.

## 0.2.0 - 2026-06-07

### Added

- Added `GET /badge.svg` for embeddable status badges.
- Added expected status matching for arrays and inclusive ranges such as `"200-299"`.
- Added tests for badge rendering, timeout handling, response time output, and expected status matching.
- Added full public project documentation: configuration, deployment, contribution guide, CI workflow, and expanded README.

### Changed

- Rewrote damaged encoded documentation and UI strings into clear English.
- Updated `wrangler.toml` examples to show production-like endpoint configuration.
- Expanded smoke checks to cover the badge endpoint.

## 0.1.0 - 2026-06-07

### Added

- Initial Cloudflare Worker with `/health`, `/status`, and HTML status page routes.
- Basic endpoint checks with timeout support and response latency reporting.
- Node built-in tests and smoke script.
