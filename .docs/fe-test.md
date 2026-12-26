# Frontend tests (Playwright)

Before working on tests, you need to pre-build the server (`bun run web:build --mode test`). If you're only editing test files, the existing build stays valid — re-run tests directly.

No `.env` or app credentials are needed. Playwright sets `FRONTEND_TESTING=true` and `BACKEND_TESTING=false` and provides dummy values from `testing/utils/src/env.ts`. Bun runs the tests, mock servers and web server by default. `COVERAGE=true` runs the web server on Node for V8 coverage and collects Chromium coverage.

## File conventions

- Functional tests: `*.spec.ts` (all files except `*.visual.spec.ts`).
- Visual tests: `*.visual.spec.ts`.
- Per-feature fixtures: `*.utils.ts` co-located in `__tests__/` alongside the spec file.
- Always import `test` and `expect` from `~tests/frontend/fixtures`, not from `@playwright/test`. Per-feature fixture sets are composed with `mergeTests()`.
- To limit the screens for a visual test, import `onlyOn` from `~tests/frontend/tags` and pass it as test details: `test("Title", onlyOn.biggest, async ({ page }) => { … })`. The same tags work on `test.describe`: `biggest` runs on `1440-chrome`, `middle` on `600-chrome`, `smallest` on `320-safari`, and `mobile` on both `320-safari` and `600-chrome`.

## Visual tests routine

Start Docker and run the tests from the repo root. The build, test runner, web server, snapshots and coverage stay on the host. Docker starts the Playwright browser server in the same versioned Linux image locally and in CI, then removes the container after the run. No local browser installation is needed.

```sh
bun run frontend:test '\.visual\.spec\.ts'
# Regenerate only the intended snapshots, e.g.:
bun run frontend:test 'login-screen\.visual\.spec\.ts' --update-snapshots
```

The browser connects to the host app over Playwright's WebSocket tunnel. `PORT` selects the app port (default `3000`); the browser server uses a separate, random loopback port. Set `PW_SERVER=true` to require a fresh web server instead of reusing a running one.

For native debugging with locally installed browsers, set `PW_DOCKER=false`. Keep the default container setup when updating snapshots. CPU architecture can still affect rendering; CI uses Linux x64.

If you already run a matching Playwright server, `PW_TEST_CONNECT_WS_ENDPOINT` skips container management. To let that server reach the host app, set `PW_TEST_CONNECT_EXPOSE_NETWORK='<loopback>:3000'` (adjust for `PORT`). Only expose the app to a trusted server.

## API mocking

Every test uses the `api` fixture (auto-injected). All tRPC calls are intercepted — no real backend is called in functional tests.

- `api.mockFirst(key, handler)` — pushes a handler to the top of the stack (highest priority). Handlers can be a plain value, an async function, or throw `TRPCError` to simulate errors.
- `api.mockLast(key, handler)` — pushes a handler to the bottom (baseline/default).
- `api.createPause()` — returns `PromiseWithResolvers<void>`; `await pause.promise` inside a handler suspends the call; `pause.resolve()` / `pause.reject()` resumes it. Use to test loading states.
- `await api.getActions()` — waits for observed API requests to log their actions, including every call in a batch. It does not wait for paused mock handlers or requests still queued inside the app.
- Always throw `TRPCError` in mock handlers, never plain `Error`.
- Mock handler calls the destination page (if navigation is going on), not just the current one.
- Intentional errors (e.g., testing mutation failure UI) might trip `autoVerifyNoConsoleMessages`. Use `consoleManager.ignore(message)` to suppress expected errors.

## Auth helpers

- `api.mockUtils.noAuthPage()` — mocks `account.get` to throw UNAUTHORIZED and mocks the currency list. Returns `{ unmockAccount, unmockCurrency }` for cleanup.
- `api.mockUtils.authPage()` — sets the auth cookie and mocks `account.get`, `accountSettings.get`, `debtIntentions.getAll`, etc. with sensible defaults. Returns `{ peer, account }` with faker-generated data.
- `api.mockUtils.mockPeers(...peers)` — registers peer fixtures resolvable via `peers.get`.

## Cache and query assertions

- `snapshotQueries(async () => { … }, opts)` — wraps an action, diffs the React Query dehydrated cache before/after, and writes two snapshots next to the spec file: `.cache.json` (cache diff) and `.queries.json` (actions taken).
  - `opts.name` — snapshot file suffix for multiple calls in one test.
  - `opts.blacklistKeys` / `opts.whitelistKeys` — filter which tRPC keys appear, use to ignore keys that we don't necessarily track in a given test case.
  - `opts.skipCache` / `opts.skipQueries` — skip one of the two snapshot types.
  - Default blacklist: `account.get`, `currency.getList`, `debtIntentions.getAll`, `accountConnectionIntentions.getAll`.
- `awaitCacheKey(key, options)` — waits for a tRPC query or mutation to reach a target count in the cache.
  - Plain number → at least N successes.
  - `{ success: M, error: N, loading: O, idle: P }` → a given amount of queries in given statuses.
  - `{ input: {...} }` → filter by query input or mutation variables.
  - `{ total: true }` → count success and error from the start of the test, not since the last call.

## SSR and loading states

Don't pause an SSR-prefetched query — the SSR stream hangs until server kills it (`ERR_EMPTY_RESPONSE`).

## Shared locators

Prefer semantic locators (`getByRole`, `getByLabel`, `getByText`). When selecting a non-semantic UI unit, expose an explicit `testID` and use `getByTestId`. Never select by `data-slot` or XPath; both are lint errors, including in shared fixtures.

Fixture-provided locators available in every spec:

| Name                  | Selects                                           |
| --------------------- | ------------------------------------------------- |
| `loader`              | `[aria-label="Loading"]`                          |
| `icon(name)`          | icon by its typed name, e.g. `icon("trash")`      |
| `skeleton`            | active skeleton element                           |
| `modal(title?)`       | Modal dialogs and confirmation alert dialogs      |
| `toast`               | Alert dialogs inside the toast region             |
| `errorMessage(text?)` | `[data-testid="error-message"]`                   |
| `emptyCard(text?)`    | `[data-testid="empty-card"]`                      |
| `withLoader(locator)` | elements inside `locator` that contain the loader |

## Toast assertions

- `verifyToastTexts(text | texts[], timeout?)` — asserts exactly the given toasts are visible (sorted comparison), then programmatically dismisses them. Clear toasts before taking any screenshot other than `{ overlay: toast }`.
- `clearToasts(n)` — dismiss N toasts without asserting text.

## Visual test quirks

- `expectScreenshotWithSchemes(name, opts)` — takes a screenshot in both light and dark mode, joins them side-by-side, and compares to a named snapshot. Masks the sticky menu by default. Pass `locator` to clip to a specific element.
- For modals, confirmation dialogs and toasts, pass `overlay` instead of `locator`. This masks the page behind the overlay, including the sticky menu, while preserving rounded corners and gaps between stacked toasts. The theme probe defaults to `pixelsPreset: "surface"` and `shift: 12`. Use `expandPixels` to include shadows or controls outside the clip.

```ts
await expectScreenshotWithSchemes("confirm", { overlay: modal() });
await expectScreenshotWithSchemes("notifications", { overlay: toast });
```

- The web build bundles a pinned version of Inter. When upgrading `@fontsource-variable/inter`, check visual snapshots across browsers and keep `apps/web/public/inter-license.txt` in sync with its license.
- When using a locator, always use a named locator fixture defined in `utils.ts` (e.g. `avatarForm`) rather than inline expressions like `page.locator("form").first()`. This keeps visual tests readable and lets fixture names serve as stable contracts.
- Visual snapshots live in `*-snapshots/` directories next to the spec.
- When clipping to an element with rounded corners or shadows (e.g., a `Card`), use `pixelsPreset` and `shift` to probe a solid pixel.

```ts
await expectScreenshotWithSchemes("card", {
	locator: cardLocator,
	pixelsPreset: "surface",
	shift: 8,
});
```

`shift: 8` probes `[8, 8]`; a tuple such as `[8, 60]` selects an explicit coordinate. A callback receives the clip's bounding box, e.g. `shift: ({ height }) => [0, height - 1]` probes the last pixel of the first column. Only the theme probe shifts; sticky-menu mask checks remain unchanged. Do not use the email canvas (`#eaebed`) or masked regions as theme probes. `"warning"`, `"warning-subtle"`, and `"danger"` cover the corresponding input backgrounds; warning uses the subtle shade without hover on touch Safari.

If a theme probe times out, the error samples the last captured screenshot at `[0,0]` through `[19,19]` (or the available diagonal for smaller images). It reports the first run of at least three identical pixels, with a matching preset suggestion for that theme or the novel RGB color. These are diagnostics only; the failed assertion is never bypassed.

## Faker and time

- The `faker` fixture is seeded deterministically from the test title — tests produce the same random data on every run.
- Time is frozen server-side to `2020-01-01`. Browser `Date` / `Temporal.Now` are also overridden to the time of page navigation.

## Timezone and locale

Server runs at UTC / `ru-RU`; browser client is set to `America/Los_Angeles` / `en-US`. This is intentional to catch SSR hydration mismatches. Reference `localSettings` from `~tests/frontend/consts` when formatting dates in assertions.

## Navigation

Always call `await page.navigate({ to: '/debts/$id', params: { id: debtId } })` after all mocks are set up. Argument is strongly typed with project's navigations available.
To verify current url use `await page.expectUrl(...)` with the same argument.

## DateInput

Use `dateInput()` for the default `"Date"` field or pass its label, e.g. `dateInput("Issued on")`. Both `fillDate(field, date)` and `expectDate(field, date)` accept a `Temporal.PlainDate`.

## NumberInput (react-aria)

Always query `NumberInput` by ARIA role and label (otherwise your query will result in two inputs):

```ts
const amountInput = page.getByRole("textbox", { name: "Amount" });
```

Values are only committed to the form on blur, not on each keystroke. After `fill()`, press `Tab` to trigger the blur and update the form state:

```ts
await amountInput.fill("10");
await amountInput.press("Tab");
```

## Null narrowing

Use `import assert from "node:assert"` with `assert(value)` to narrow potentially-`undefined` array elements to their concrete type. This throws at runtime if the assertion fails, surfacing test setup bugs immediately instead of producing confusing downstream errors.

```ts
const [first, second] = generateFoo({ amount: 2 });
assert(first);
assert(second);
// first and second are now non-nullable
```

Prefer this over TypeScript's `!` non-null assertion (`foo!`) in test files.

## Other utilities

- `cookieManager.addCookie(storeName, value)` — pre-set store cookies (e.g. `SETTINGS_STORE_NAME`) before navigation.
- Shared data generators live in `testing/playwright/generators/`. Use `generateAmount`, `generateCurrencyCode`, etc. rather than building raw objects inline.
