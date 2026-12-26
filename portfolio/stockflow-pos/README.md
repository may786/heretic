# StockFlow POS

A local-first inventory and point-of-sale application for small retailers. This portfolio demo explores a common business problem: keeping inventory accurate when orders contain multiple items.

## Features
- Responsive operations dashboard with stock, low-stock alerts, sales and revenue.
- Searchable SKU catalog, product creation, restocking, cart and checkout.
- Persisted products, sales and sale line items in SQLite.
- Integer minor units for money, server-controlled pricing and atomic sale transactions.
- Validation and API errors for duplicate SKUs, invalid inputs and insufficient stock.

## Run locally
Requires Node.js 24+ (uses built-in SQLite; no third-party packages required).

```sh
npm start
npm test
```
Open http://127.0.0.1:3000. The app seeds three fictional products on first run. Set `DB_PATH` or `PORT` to override defaults.

## Architecture
Browser UI → JSON HTTP API → inventory service → SQLite. Checkout runs in a transaction: validate the cart, read prices and available stock, write sale and lines, then commit. Failure rolls back the transaction.

| Method | Route | Purpose |
|---|---|---|
| GET | /api/products | Catalog |
| POST | /api/products | Create product |
| POST | /api/products/:id/restock | Receive stock |
| POST | /api/sales | Check out cart |
| GET | /api/sales | Recent transactions |
| GET | /api/summary | Dashboard metrics |

Checkout body: `{"items":[{"product_id":1,"quantity":2}]}`. Prices are never accepted from the cart.

## Engineering trade-offs
This is a single-store, local development demo. It intentionally does not include authentication, taxation, payments, returns, or multi-location inventory. Do not expose it to the public internet without adding access control, HTTPS, request limits and deployment hardening.

## Extend it
1. Add an idempotency key to prevent duplicate checkout requests.
2. Introduce user roles, audit history and stock adjustment reasons.
3. Add a sales report grouped by day and product, with pagination.

This project is AI-assisted portfolio practice. Review and extend the implementation before presenting it in interviews.
