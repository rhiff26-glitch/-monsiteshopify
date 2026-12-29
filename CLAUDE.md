# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository Purpose

This repository is the workspace for managing the **Jdkg** Shopify store (`jdkg-2.myshopify.com`). It also contains a standalone 3D showcase site (see "3D Showcase Site" below). The primary workflow is operating the store through the **Shopify MCP server** tools available in this session. Store operations (products, collections, orders, inventory, discounts, analytics) are executed via MCP tool calls, not via code or CLI.

## Store Context

| Field       | Value                       |
|-------------|-----------------------------|
| Store name  | Jdkg                        |
| Domain      | jdkg-2.myshopify.com        |
| Plan        | Basic                       |
| Currency    | EUR                         |
| Timezone    | CEST (Central European Summer Time) |
| Country     | Spain                       |

## Available Shopify MCP Tools

### Built-in shortcut tools (prefer these when they match the task)

| Tool | Purpose |
|------|---------|
| `get-shop-info` | Retrieve store details |
| `get-product` / `search_products` | Look up products |
| `create-product` / `update-product` | Manage products |
| `bulk-update-product-status` | Activate/draft/archive products in bulk |
| `get-collection` / `search_collections` | Look up collections |
| `create-collection` / `update-collection` | Manage collections |
| `add-to-collection` | Add products to a collection |
| `list-orders` / `get-order` | View orders |
| `list-customers` | View customers |
| `get-inventory-levels` / `set-inventory` | Check and adjust stock |
| `create-discount` | Create percentage-based discount codes |
| `run-analytics-query` | Run ShopifyQL analytics queries |
| `get-new-store-previews` | Preview new store themes |
| `switch-shop` | Switch the connected store |

### GraphQL — for everything else

When no built-in tool covers the resource (e.g. metafields, metaobjects, pages, blogs, markets, translations, publications, gift cards), use:
- `graphql_query` for reads
- `graphql_mutation` for writes
- `graphql_schema` to look up available types and fields
- `validate_graphql_codeblocks` to validate queries before running them
- `search_docs_chunks` to search Shopify developer documentation

**Never tell the user data is unavailable simply because there is no built-in tool for it.** The GraphQL tools cover the full Shopify Admin API.

## GraphQL Conventions

- API version is managed by the MCP server; do not hardcode it in queries.
- Always request `userErrors` in mutations and surface them to the user.
- Use `search_docs_chunks` or `graphql_schema` to discover field names before writing queries — field names in the Shopify Admin API are not always obvious.
- Prefer cursor-based pagination (`first: N, after: $cursor`) for list queries.

## 3D Showcase Site

Vite + React + TypeScript + React Three Fiber. Standalone: it only links to the store, it does not call Shopify.

- `npm install`, `npm run dev`, `npm run build` (runs the type check first), `npm run preview`
- Colours, speeds, camera views, quality tiers and store URL: `src/config.ts`
- 3D: `src/scene/`; HTML/HUD and SVG fallback: `src/ui/`; scroll state and device detection: `src/lib/`
- Force a render mode with `?mode=high`, `?mode=low` or `?mode=fallback`
- Type checks do not catch shader errors: check the browser console after upgrading `three`

## Working with This Repository

Git is used for:
- The 3D showcase site (`src/`).
- Storing scripts, configuration files, or export data related to the store.
- Tracking changes to any theme or app code added in the future.

Development branch for this session: `claude/claude-md-docs-hpje8i`. Push changes there and open a PR when requested.
