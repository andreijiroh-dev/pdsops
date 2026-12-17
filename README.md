# `pdsops` CLI

Unified CLI for running and managing a AT Proto PDS in one npm package, intended to safely swap from the regular PDS distribution with the same configs and datastore.

## AI disclosure and stability status

This project is built with help of Gemini 4 Hydrogen/Neon models using [OpenCode][oc] (routed
through [Google Cloud Agent Platform API][vertex-ai] to utilize the free monthly Google Cloud
credits for Google AI Pro subscribers) and [Antigravity CLI][antigravity] (for using the included
usage covered under AI Pro plan, more specifically the discounted student monthly plan with YouTube
Premium bundled in).

[oc]: https://opencode.ai
[vertex-ai]: https://docs.cloud.google.com/gemini/platform
[antigravity]: https://antigravity.google/product/antigravity-cli/ 

As a freshly-released project, consider this one experimental although I'll be testing this in
production over at my Uberspace Asteroid for running my own PDS. The underlying AT Proto TypeScript
SDKs from [Bluesky Social][atproto-sdk] are considered stable enough for production use.

[atproto-sdk]: https://github.com/bluesky-social/atproto

## Installation

With your favorite JavaScript package manager:

```bash
npm i -g @andreijiroh-dev/pdsops
pnpm i -g @andreijiroh-dev/pdsops
```

If you prefer to run it from source, make sure you have Node.js v26+ and pnpm installed.

```bash
pnpm install # for dependencies
pnpm node ./src/index.ts serve # to run the server
```

## License

This project follows the upstream licenses for the reference PDS distribution as well as the
underlying `@atproto/*` packages from Bluesky Social PBC under the MIT license.
