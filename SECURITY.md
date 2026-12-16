# Security Policy

## Supported versions

Security fixes land on `develop` and ship with the next release. Only the latest release is supported.

## Reporting a vulnerability

Please do not open a public issue for a security problem.

Report it privately through GitHub: **Security** tab → **Report a vulnerability**
(<https://github.com/WhiteWoodTech/hashquiz/security/advisories/new>).

Include, if you can:

- the affected version or commit, and the mode (local server or Supabase);
- the steps or a minimal proof of concept;
- the impact you expect.

We aim to acknowledge a report within 7 days and will keep you informed until it is fixed.
Reporters are credited in the release notes, unless they prefer otherwise.

## Scope

In scope: the packages and apps of this repository (`packages/`, `apps/`), the `hashquiz` CLI and its
local server, the Supabase backend (migrations, Edge Function) and the GitHub workflows.

Out of scope: third-party decks, and deployments you run yourself with a configuration that differs from
[`docs/DEPLOY.md`](docs/DEPLOY.md).
