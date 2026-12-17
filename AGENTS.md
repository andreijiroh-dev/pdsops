# AGENTS.md

Guidance for coding agents working in `pdsops` project.

## Project Overview
`pdsops` (npm package: `@andreijiroh-dev/pdsops`) unifies two Bluesky ATProto PDS tools into a single Node.js/TypeScript CLI package:
1. **Reference PDS service** (`pdsops serve`): wraps `@atproto/pds` (`PDS.run`) with custom HTTP routes implemented in Hono (`src/service/app.ts`) and bridged into `pds.app` via `@hono/node-server`'s `getRequestListener`.
2. **`pdsadmin` operations** (`pdsops account`, `pdsops create-invite-code`, `pdsops request-crawl`): native TypeScript replacements for Bluesky's `pdsadmin/*.sh` scripts using Commander.js and Node's built-in `fetch`.

## Tech Stack & Conventions
- **Runtime**: Node.js 26+ with native TypeScript execution (`erasableSyntaxOnly: true`, `rewriteRelativeImportExtensions: true`, `verbatimModuleSyntax: true`).
- **Package Manager**: `pnpm` (`pnpm@12.29.0`).
- **Module System**: ESM (`"type": "module"`, `"module": "NodeNext"`). Keep relative imports using `.ts` extensions in `src/`.
- **HTTP Layer**: Hono (`hono`, `@hono/node-server`) mounted onto `@atproto/pds`'s Express `pds.app` via explicit route methods (e.g. `pds.app.get('/tls-check', listener)`) so Express preserves `req.url`. Do **not** attempt to replace `@atproto/pds`'s internal Express app unless forking `@atproto/pds` and `@atproto/xrpc-server`.
- **CLI Layer**: Commander.js (`commander`). Commands accept an optional `deps` object for dependency injection (`fetch`, `stdout`, `prompt`, `generatePassword`, `env`, `runPds`) to keep unit tests fast and network-free.

## Repository Layout
```text
src/
├── index.ts                      # Executable CLI entrypoint (#!/usr/bin/env node)
├── cli.ts                        # Commander program & subcommand registration
├── cli.test.ts                   # CLI registration & dispatch tests
├── commands/
│   ├── serve.ts                  # `pdsops serve`
│   ├── account.ts                # `pdsops account <list|create|delete|takedown|untakedown|reset-password>`
│   ├── create-invite-code.ts     # `pdsops create-invite-code`
│   ├── request-crawl.ts          # `pdsops request-crawl`
│   └── admin.test.ts             # Unit tests for admin commands & env parsing
├── lib/
│   └── pds-client.ts             # Env file loader (/pds/pds.env) & XRPC fetch client
└── service/
    ├── index.ts                  # PDS.run() wrapper, invite config, version helper
    ├── app.ts                    # Hono app (/tls-check)
    └── app.test.ts               # Hono route & version helper tests
```

## Common Commands
- Typecheck: `pnpm typecheck`
- Build (`dist/`): `pnpm build`
- Run tests: `pnpm test` (uses `node --test 'src/**/*.test.ts'`)
- Run in dev: `pnpm dev -- --help` or `node src/index.ts --help`
