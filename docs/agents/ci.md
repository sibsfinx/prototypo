# CI

Run `bash scripts/cloud-ci.sh` in this environment. That run is the CI result. It follows `.github/workflows/ci.yml`.

`bash scripts/cloud-setup.sh` is the reusable bootstrap. It is idempotent. `cloud-ci.sh` calls it first. Both put `/usr/local/bin` ahead of other Node installs.

## What the scripts install

- Node 24.23.0 and pnpm 11.25.0, the versions in the workflow and `package.json` engines
- `typos` 1.51.1 and `betterleaks` 1.9.0, the versions in `product-dev-harness/mise.toml`
- `pnpm install --frozen-lockfile`
- Playwright Chromium for `pnpm test:bdd`

## What `cloud-ci.sh` runs

| Job | Command | Failure |
|---|---|---|
| build | `pnpm test:unit`, `pnpm lint`, `pnpm build` | lint matches the workflow: recorded, and it does not fail the script |
| bdd | `CI=true pnpm test:bdd` | fails the script |
| docker | `docker build -t prototypo:latest .` | fails the script, including when `docker` is not installed |

## Done

The script prints `<job>:0` or `<job>:<code>` for unit, lint, build, bdd, and docker. A missing tool is a failed step.
