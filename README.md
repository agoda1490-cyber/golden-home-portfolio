# Golden Home Portfolio

Arabic RTL portfolio website for Golden Home.

## Deployment

This repository is configured for Cloudflare Workers with `wrangler.toml` at the repository root. The Worker uses the `GOLDEN_HOME_DATA` KV binding and the `ADMIN_PASSWORD` secret.

## Routes

- `/` — public company portfolio
- `/admin` — protected content management
- `/api/site` — public site data

## Content

Add real project photos and video links through the admin page. The public portfolio intentionally does not present sample imagery as completed company work.
