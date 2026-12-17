# Hand-Off: Initial Setup of `pdsops-cli`

**Date:** 2026-12-17  
**Goal:** Unify Bluesky's reference PDS service entrypoint (`service/index.ts`) and `pdsadmin` CLI (`pdsadmin.sh` + `pdsadmin/*.sh`) into a single TypeScript/Node.js package (`pdsops`).

---

## Key Architectural Decisions

### 1. Hono on top of `@atproto/pds` (Option 1)
- `@atproto/pds` internally constructs an Express `app` inside `PDS.create()` and wires up auth, well-known, CORS, `@atproto/xrpc-server`, and WebSocket upgrades/sequencer lifecycle in `PDS.start()`.
- Replacing Express inside `@atproto/pds` would require forking `@atproto/pds` and `@atproto/xrpc-server`.
- Instead, custom HTTP routes (starting with `GET /tls-check`) are written in **Hono** (`src/service/app.ts`) and mounted onto `pds.app` inside `PDS.run({ onCreated })` using `@hono/node-server`'s `getRequestListener(serviceApp.fetch)`.
- Routes are mounted explicitly (`pds.app.get('/tls-check', listener)`) rather than `pds.app.use(...)` so Express preserves `req.url` for Hono.

### 2. Commander.js for the CLI Layer
- Chosen over `oclif` for minimal overhead, clean Node 26 native TypeScript + ESM compatibility (`erasableSyntaxOnly`), and straightforward unit testing via dependency injection.
- `bin.pdsops` in `package.json` points to `dist/index.js`.

### 3. Ported `pdsadmin` Subcommands
All XRPC-based `pdsadmin` commands were ported to TypeScript using Node's built-in `fetch`, `node:crypto`, and `node:readline/promises`:
- `pdsops serve` — starts the reference PDS distribution (`DISTRO_VER = '0.4'`, `applyInviteConfig`, `/tls-check` via Hono).
- `pdsops account list` — paginates `com.atproto.sync.listRepos` + `com.atproto.admin.getAccountInfo` and prints a formatted table.
- `pdsops account create [email] [handle]` — interactive prompts if omitted, generates a 24-char password, mints a single-use invite code, and calls `com.atproto.server.createAccount`.
- `pdsops account delete <did>` — interactive confirmation (or `--yes`) + `com.atproto.admin.deleteAccount`.
- `pdsops account takedown <did>` / `untakedown <did>` — `com.atproto.admin.updateSubjectStatus`.
- `pdsops account reset-password <did>` — generates password + `com.atproto.admin.updateAccountPassword`.
- `pdsops create-invite-code` — `com.atproto.server.createInviteCode` (supports `--use-count` and `--for-account`).
- `pdsops request-crawl [hosts]` — `com.atproto.sync.requestCrawl` (defaults to `PDS_CRAWLERS`).
- *(Note: `pdsadmin/update.sh` was intentionally omitted as it is specific to Docker Compose + `systemd` host VM updates.)*

### 4. Configuration & Env Loading
- `src/lib/pds-client.ts` reads `PDS_HOSTNAME`, `PDS_ADMIN_PASSWORD`, and `PDS_CRAWLERS` from `process.env`, falling back to `PDS_ENV_FILE` (default `/pds/pds.env`, or `--env-file <path>` per command).

---

## Verification Status
All checks passed after the final edits:
- `pnpm typecheck` (`tsc --noEmit`) — passed
- `pnpm build` (`tsc` -> `dist/`) — passed
- `pnpm test` (`node --test 'src/**/*.test.ts'`) — 17/17 tests passed across 7 suites

## Suggested Next Steps
- Add integration tests against an ephemeral in-process `PDS` instance if desired.
- Add containerization (`Dockerfile`) or release/publish workflow if distributing `pdsops` as a standalone package/image.
