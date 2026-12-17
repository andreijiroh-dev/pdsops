# Contributing guidelines

We welcome contributions into this project, especially around expanding and adding features beyond what's shipped in the reference PDS distribution from the Bluesky team. But before you do, please review our contributing guidelines first so you know what to do.

## Prerequisites

* Review [the Linux DCO](https://policies.recaptime.dev/community/open-source/linux-dco), [code of conduct](https://policies.recaptime.dev/community/code-of-conduct) and this project's [AI policy](./AI_POLICY.md).
* If contributing through Tangled as a GitHub or GitLab user, link your primary email address (if it's separate from the one linked on your Atmosphere account) or the one you use for open-source contributions in Tangled settings using the same Atmosphere account you use for Bluesky and other apps.
* We are using Node.js v26 with pnpm here, so you might need to either `npm i -g pnpm` (simplified) or `npm i -g corepack && corepack enable pnpm` (using corepack) if you don't have it installed.

## Submitting issues and patches

Issues such as bug reports and feature requests relating into the CLI itself, as well as patches/merge requests, should go over at [Tangled](https://tangled.org/lairland.is-a.dev/pdsops) or [GitLab](https://gitlab.com/andreijiroh-dev/pdsops). If we think this should be upstreamed into the main [AT Proto TypeScript SDKs repo](https://github.com/bluesky-social/atproto) (i.e. reference PDS related bug, protocol, etc.), we may close them and ask you to go there instead.

## Regarding AI-assisted/generated contributions

While we openly use AI tools here to help maintain the project, external contributors (as well as maintainers themselves) should review its outputs and test them manually as well as able to explain them in plain language without asking for the entire transcript. In commit messages, AI tool disclosures should be either in the form of `Assisted-by`/`Generated-by` commit trailers and/or briefly explain how you use AI tools on your contributions rather than being a co-author as specified by `Co-authored-by` commit trailer. Commit messages should be written in your own voice (with some AI assistance allowed for minor issues and translation) and not entirely AI-generated.

If you use an AI agent, do not let it autonmously submit issues and patches on its own without you reviewing them. Even if you use agents, you should submit them under your name rather than a dedicated bot account for accountability reasons under the DCO (maintainers may use bot accounts for routine actions like triaging issues and occassional dependency updates via CI). It's the maintainer's discretion to close and/or lock them with or without notice if it is spammy or low-effort "AI slop from hell".
