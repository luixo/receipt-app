# Prerequisites

- Node.js (version pinned in `.nvmrc`)
- Bun (version pinned in `packageManager` field of `package.json`)

## Getting code

Clone the repository

```sh
git clone git@github.com:luixo/receipt-app.git
cd receipt-app
```

Install dependencies

```sh
bun install
```

To run a development build, you need to copy `.env.example` file as `.env` and fill with proper values.

Run development (web & mobile):

```sh
bun run dev
```

## Docker images

```sh
docker build -f apps/web/Dockerfile --build-arg VITE_COMMIT_SHA="$(git rev-parse --short HEAD)" -t receipt-web .
docker build -f apps/bot/Dockerfile -t receipt-bot .
```

The web build accepts two public values: `VITE_COMMIT_SHA` (defaults to `unknown`) and `VITE_SENTRY_DSN` (optional). Use `.env.example` for web and `apps/bot/.env.example` for the bot to supply runtime credentials.

## Testing email locally

With Docker running, start Mailpit in one terminal and leave it running:

```sh
bun run mailpit:dev
```

# Testing

## Backend

Backend tests only cover the API layer.

DB used in API is bootstrapped with empty (though migrated) database for each individual test.

To run backend tests:

```sh
bun run backend:test
```

In case snapshots need to be updated, run:

```sh
bun run backend:test --update
```

On completion, tests provide coverage report in `testing/vitest/coverage` directory.

### Tests structure

Each test file is named after the file it tests, with `.test.ts` suffix.

Erroneous calls should verify inputs and all errors that might happen in an API call.

Succesful calls should verify the DB diff after the call as well as side effects (external services being called, cookies being set etc.). If possible, potential unintended effects on DB should be checked (e.g. if a call is supposed to affect a receipt, check other receipts are not affected).

Snapshots should preferably be used to verify DB diffs, but not call results.

## Frontend

Frontend tests only cover the UI layer (all data is mocked).
Set `COVERAGE=true` to generate a report in `testing/playwright/coverage`.

### Prebuild app locally

```sh
# Mode is needed to run test-specific code
bun run web:build --mode test
```

#### Testing in development with HMR

Alternatively to prebuild, you can run tests against dev environment.
There might be light discrepancy for functional tests. Use a test build (`--mode test`) for visual regression tests.

```sh
# Mode is needed to run test-specific code
bun run dev --mode test
```

### Functional tests

To run (functional) frontend tests:

```sh
bun run frontend:test --project functional
```

### Visual regression tests

```sh
bun run frontend:test '\.visual\.spec\.ts'
```

Append `--update-snapshots` to regenerate baselines. See [Frontend tests](.docs/fe-test.md) for filtering, port settings and screenshot guidelines.

### Tests structure

Each test file is named after the file it tests, with `.spec.ts` (functional tests) or `.visual.spec.ts` (visual regressions tests) suffix.

Functional tests should verify the query cache change on tested action as well as the amount of calls to the API (via `snapshotQueries` fixture). Page test should end with a switch to a different page.

Visual regression tests should verify against screenshots made with `expectScreenshotWithSchemes` fixture to ensure both color schemes are covered.

### Troubleshooting

For headed debugging, install local browsers with `bunx playwright install` and run `PW_DOCKER=false bun run frontend:test --project functional --headed`. Use the default container setup to update screenshots.
