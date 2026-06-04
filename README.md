# SHOPLINE Smart Collection Sync

SHOPLINE smart collection diff sync: configure scheduled tasks and API credentials in one admin UI. Compare source collection Top N vs target collection full set, then set or clear product metafields via Admin REST.

## Architecture

```text
Config UI (React, en/zh) → REST API → Scheduler (node-cron) → Diff Engine → SHOPLINE adapters
```

| Layer | Role |
|-------|------|
| Storefront GraphQL | Read collections/products (`@inContext` configurable per task) |
| Admin REST | Write product metafields |

Default `@inContext`: `country: US`, `language: EN`, `saleChannel: "web"`.

## Quick start

```bash
npm install
cd backend && cp .env.example .env
npm run db:push -w backend
npm run dev
```

- API: http://localhost:3001
- UI: http://localhost:5173 (default language: English)

## Task flow

1. Fetch source collection Top N (Storefront, `BEST_SELLING`)
2. Fetch all products in target collection (Storefront, paginated)
3. `A − B` → set metafield; `B − A` → clear metafield
4. Persist execution log

## Project layout

- `backend/` — Express, Prisma, scheduler, diff engine, SHOPLINE integration
- `frontend/` — Task list, editor, logs, i18n (en/zh)
