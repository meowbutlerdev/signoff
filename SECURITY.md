# Security Policy

## Token & Data Privacy

- Signoff runs entirely inside your own GitHub Actions runner.
- By default (`ai_classifier: false`), it communicates **only** with `https://api.github.com/graphql` using your workflow's `GITHUB_TOKEN` (or optional `GH_PAT`).
- No telemetry, analytics, or commit contents are sent to any third-party server unless you explicitly opt in to `ai_classifier: true` (which calls GitHub Models at `https://models.github.ai/inference/chat/completions` using your `GITHUB_TOKEN` with `models: read` permission).

## Reporting a Vulnerability

If you discover an SVG XSS/injection issue, token exposure bug, or workflow security vulnerability, please open a private GitHub Security Advisory instead of a public issue. We will respond within 72 hours.
