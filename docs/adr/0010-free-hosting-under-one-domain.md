---
status: proposed
---

# Deploy on free tiers, under one domain

Proposed: Next.js on Vercel, the Express API and worker on Render, Postgres on Neon, and Cloudflare DNS putting the app and the API on subdomains of one domain Tarun owns (for example `chat.<domain>` and `api.<domain>`). Same domain means same site, so the session cookie works and the browser calls the API directly. Cloudflare Turnstile (free) guards sign-up. Locally, one `docker compose up` runs everything.

The status stays proposed until the MVP is measured on Render's free plan (512 MB RAM, 0.1 CPU): peak memory and time to process a 100-page PDF.

## Considered Options

- Cloudflare Workers for the API: 10 ms of CPU and 128 MB per request on the free plan, and no native modules, so no PDF parsing or local embeddings.
- Forwarding API calls through Vercel rewrites to keep one origin: a 30-second proxy limit cuts long answers and large uploads.
- Hugging Face Spaces: the free CPU tier is unreliable for new accounts.
- AWS: see ADR 0002.

## Consequences

- Render's free service sleeps after 15 minutes idle; the first request after that waits about a minute.
- Fallbacks if the measurement fails: Cloudflare Workers AI for embeddings, or a free VM running Docker Compose behind a Cloudflare Tunnel.
