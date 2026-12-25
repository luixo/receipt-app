# Backend: `apps/web/src/handlers/**`, `packages/db/**`

Backend uses tRPC to route the data. We're targeting

## Adding a procedure

- One procedure per file; the file exports exactly `procedure`. The router `index.ts` re-aliases it to a camelCase key.
- Sub-router `index.ts` files export a plain object, not `t.router(...)`.
- Input schemas use `z.strictObject`.
- Name input schemas `<verb><Entity>Schema`; scalar schemas live in `handlers/validation.ts`.
- If the response of a procedure can be requested multiple times simultaneously (e.g. an item description, a list with an offset) you should use `queueCallFactory(batchFn)` for dataloader batching, in other cases a direct `.query/mutation(…)` will do. If you use dataloader technique - read `apps/web/src/handlers/receipts/get.ts` for a single entity example and `apps/web/src/handlers/receipts/get-paged.ts` for a list example.
- Error messages are sentence-cased, quote ids in double quotes, and end with a period.
- Reuse `getAccessRole` from the router's `utils.ts` for access checks; it accepts `Database | QueryCreator<DB>` so it works inside transactions.
- Mark unreachable defensive branches (never happens, but types don't think so, e.g. we just checked it with a filter function, but types don't know that) with `/* c8 ignore start */ … stop */`.

## Tests

See `@.docs/be-test.md` for details.

## Database

- No repository layer: queries are written inline in procedure files against `ctx.database`.
- Use transaction if some operations are needed to be atomic: `ctx.database.transaction().execute(async (tx) => …)`.
- Migrations are `NNNN-kebab-name.ts` exporting `up`/`down`; table and index names come from `packages/db/migration/consts.ts`, and index/trigger names are colon-delimited.

## IDs and types

- All primary keys are generated in the application layer via `ctx.getUuid()` — the DB never generates UUIDs. Cast to the appropriate flavored type: `const id: ReceiptId = ctx.getUuid()`.
- IDs are nominal via `string & { __flavor?: "<table>" }` in `packages/db/src/ids.ts`. Zod schemas brand them via `.transform<XId>(flavored)`. New tables require a new entry in `ids.ts` and a corresponding schema in `validation.ts`.

## Temporal types

All timestamp columns deserialize to `Temporal` types (`ZonedDateTime`, `PlainDate`, etc.) via a Kysely plugin. Never pass a JS `Date` to a query; use `~utils/date` helpers (`getNow`, `subtract`, etc.). Input schemas for dates use `temporalSchemas.*`.
Use `CURRENT_TIMESTAMP` from `~db/migration/consts` in migrations (not `` sql`CURRENT_TIMESTAMP` ``) — in tests it is replaced with a fixed timestamp (`2020-01-01`) to keep snapshot diffs deterministic.

## Batched procedures

For mutations, use `.mutation(queueCallFactory(batchFn, { cache: false }))` so identical writes reach the batch function as separate inputs. Type `batchFn` as `BatchLoadContextFn<C, I, O>` and export it when another handler calls it directly inside a transaction.

When work inside a `database.transaction()` delegates to a `batchFn` or helper, pass `{ ...ctx, database: tx }` so downstream queries participate in the same transaction.

## API rate limits

`/api/trpc` and `/api/utils/cleanup` use TanStack Pacer Lite with sliding windows. Each request must fit every applicable limit:

| Traffic                                          | Per 5 seconds | Per minute |
| ------------------------------------------------ | ------------: | ---------: |
| Anonymous, per IP                                |            10 |         30 |
| Signed in, per user ID                           |            30 |        150 |
| Bot service, shared across chats                 |            50 |          — |
| Login and password recovery, per IP (additional) |             5 |         10 |

Sessions, devices and linked bot tools share the user's allowance; impersonation counts against the admin. The bot's authorization and usage calls use its service allowance. `/api/ping` stays available for health checks. Each web process keeps its own counters and clears them on restart.

`auth.login`, `resetPasswordIntentions.add` and `auth.resetPassword` share the additional IP limit, even with a valid session. The API limiter counts requests regardless of the email or outcome.

Keep `TRUST_PROXY` off for direct connections. Behind a reverse proxy, restrict access to the proxy and have it overwrite `X-Forwarded-For` with the client IP before setting `TRUST_PROXY=true`. Otherwise visitors can share the proxy's allowance. Missing IPs share one fallback allowance.

Each HTTP batch counts once. Send `auth.*` mutations and `resetPasswordIntentions.add` individually to prevent multiple credential attempts per request. A rate limit rejection returns HTTP 429, `Retry-After` in seconds and, for tRPC, `TOO_MANY_REQUESTS`. The retry time accounts for the longest applicable wait. Rejected requests don't consume quota.

Watch for these legitimate bursts:

- A signed-out visit to a protected URL checks `user.get` twice (before and after redirect). Submitting login costs a third request. Four people signing in this way from the same Wi-Fi within five seconds can exceed the burst limit. Reloads, expired sessions and password resets also use this allowance.
- SSR runs tRPC in the visitor's request context. The 100-receipt loader test uses three requests: session, list, then one batch for details. Keep batching enabled for receipts, peers and debts; long URLs can split batches.
- Peer search debounces for 300 ms and can fetch uncached details after suggestions. Fifteen distinct searches with one follow-up batch each can use all 30 requests in five seconds. Rapid receipt edits that save on blur, multiple tabs and bot tools can add to the same total.

## Sub-router utilities

Every sub-router with shared logic should have a `utils.ts` alongside the procedure files for shared queries, access helpers, and derived types (e.g. `Role`, `AssignableRole` from zod schemas).

## New table checklist

Adding a table requires: (a) new migration file; (b) new consts block in `consts.ts` (index/trigger/constraint names); (c) `bun run db:generate-types` to regenerate `types.gen.ts`; (d) new flavored ID in `ids.ts` + zod schema in `validation.ts`; (e) `getAccessRole`-style helper in the router's `utils.ts` if access control is needed.
