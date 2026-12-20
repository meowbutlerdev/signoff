# Security Policy

## Token & Data Privacy

- Signoff runs entirely inside your own GitHub Actions runner.
- By default (`ai_classifier: false`), it communicates **only** with `https://api.github.com/graphql` using your workflow's `GITHUB_TOKEN` (or optional `GH_PAT`).
- No telemetry, analytics, or commit contents are sent to any third-party server unless you explicitly opt in to `ai_classifier: true` with your own `ai_base_url`, `ai_model`, and `ai_api_key` (which sends up to 20 ambiguous public commit headlines to your configured OpenAI-compatible Chat Completions endpoint). `ai_api_key` is accepted only via Action input/environment variables and is rejected in `profile.config.yml`.

## Reporting a Vulnerability

If you discover an SVG XSS/injection issue, token exposure bug, or workflow security vulnerability, please open a private GitHub Security Advisory instead of a public issue. We will respond within 72 hours.
