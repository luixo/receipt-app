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
On completion, tests provide coverage report in `testing/playwright/coverage` directory.

### Install playwright browsers

To run tests locally you need to install Playwright browsers:

```sh
bunx playwright install
```

### Prebuild app locally

```sh
# Mode is needed to run test-specific code
bun run web:build --mode test
```

#### Testing in development with HMR

Alternatively to prebuild, you can run tests against dev environment.
There might be light discrepancy for functional tests.
Visual regression tests will fail on screenshots (different platforms have significant difference in those).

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

Visual regression tests are run in a docker image (to be consistent on CI environments).

#### Step by step

1. Run a Playwright docker image with host network exposed and current directory linked as `/work`

NB: To expose host network on MacOS and Windows you [need](https://docs.docker.com/engine/network/tutorials/host/#prerequisites) to enable it manually in Docker settings.

```sh
docker run --rm -v ${PWD}:/work/ -w /work/ -it --entrypoint /bin/bash "mcr.microsoft.com/playwright:v$(grep -m1 '"playwright":' package.json | sed -E 's/.*"([0-9.]+)".*/\1/')"
```

2. (in Docker) Install runtime

```sh
npm install -g "bun@$(node -p "require('./package.json').packageManager.replace(/^bun@/,'').split('+')[0]")"
```

3a. (in Docker) Run tests

```sh
PW_SERVER=true bun run frontend:test
```

`PW_SERVER` env variable indicates Playwright should run web server itself.

3b. (in Docker) Run tests and update snapshots with current results

```sh
PW_SERVER=true bun run frontend:test --update-snapshots
```

#### One-liner with snapshot updating

Please, build an app on host machine inbefore (step 0 from above).

```sh
docker run --rm -v ${PWD}:/work/ -w /work/ -it --entrypoint /bin/bash "mcr.microsoft.com/playwright:v$(grep -m1 '"playwright":' package.json | sed -E 's/.*"([0-9.]+)".*/\1/')" -c "npm install -g "bun@$(node -p "require('./package.json').packageManager.replace(/^bun@/,'').split('+')[0]")" && PW_SERVER=true bun run frontend:test --update-snapshots"
```

### Tests structure

Each test file is named after the file it tests, with `.spec.ts` (functional tests) or `.visual.spec.ts` (visual regressions tests) suffix.

Functional tests should verify the query cache change on tested action as well as the amount of calls to the API (via `snapshotQueries` fixture). Page test should end with a switch to a different page.

Visual regression tests should verify against screenshots made with `expectScreenshotWithSchemes` fixture to ensure both color schemes are covered.

### Troubleshooting

If you're running on ARM Mac, you might want to use `linux/aarch64` platform.

To do that implicitly, you need to add `export DOCKER_DEFAULT_PLATFORM=linux/aarch64` in your rc file (`.zshrc` / `.bashrc`).
