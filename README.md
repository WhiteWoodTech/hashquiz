# HashQuiz

<!-- markdownlint-disable -->
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/hashquiz-logo-dark.svg" />
    <img src="docs/brand/hashquiz-logo-light.svg" alt="HashQuiz" width="360" />
  </picture>
</p>

<p align="center">
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/vuejs/vuejs-original.svg" alt="Vue" width="60" height="60" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/typescript/typescript-original.svg" alt="TypeScript" width="60" height="60" />
</p>

<p align="center">
  <strong>Kahoot-like live quizzes written in Markdown. Self-hosted, players join from their phone.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/runtime-Bun-black" alt="Bun" />
  <img src="https://img.shields.io/badge/frontend-Vue%203-42b883" alt="Vue 3" />
  <img src="https://img.shields.io/badge/realtime-WebSocket-blue" alt="WebSocket" />
  <img src="https://img.shields.io/badge/license-fair--code-orange" alt="Fair-code" />
  <img src="https://img.shields.io/badge/gitmoji-%20😜%20😍-FFDD67.svg" alt="Gitmoji" />
</p>
<!-- markdownlint-restore -->

---

Write a quiz in a Markdown file, run one command, and play it live on a projector. Players join via QR code or
join code on their phone — no account, no cloud required. Decks are plain files: version them in Git, review them
in pull requests, or generate them with the bundled Claude Code skills.

![A HashQuiz game: host screen on the left, a player's phone on the right](docs/brand/screens/demo.gif)

## Quickstart

Requires [Bun](https://bun.sh) 1.1 or later.

```bash
curl -o my-quiz.hashquiz.md \
  https://raw.githubusercontent.com/WhiteWoodTech/hashquiz/develop/tests/fixtures/demo.hashquiz.md
bunx hashquiz@beta dev my-quiz.hashquiz.md
```

Open `http://localhost:3031/host/` on the projector, players scan the QR code (same network). Edit
`my-quiz.hashquiz.md` to write your own questions, and `bunx hashquiz@beta check my-quiz.hashquiz.md` validates it.
A ready-to-deploy decks repository (Vercel + Supabase) is in
[`maxime-lenne/hashquiz-decks`](https://github.com/maxime-lenne/hashquiz-decks).

No Bun? Run a `decks/` folder with Docker ([`docs/DOCKER.md`](docs/DOCKER.md)):

```bash
docker run --rm -it -p 3030-3032:3030-3032 -v "$PWD:/data" \
  -e HASHQUIZ_PUBLIC_HOST=<your LAN IP> ghcr.io/whitewoodtech/hashquiz:beta
```

Telemetry is off by default. `HASHQUIZ_TELEMETRY=1` sends anonymous counters (version, number of games and
players, never names or content); see [`docs/TELEMETRY.md`](docs/TELEMETRY.md).

## Features

- **`.hashquiz.md` format** — write quizzes in Markdown with YAML frontmatter
- **Real-time WebSocket** — sub-second sync between host and players
- **Multi-select answers** — players toggle choices until the timer ends
- **Score by speed** — faster correct answers earn more points
- **Host dashboard** — timer ring, live answer count, bar chart reveal
- **Player mobile UI** — 2×2 answer grid, timer, feedback screen, confetti podium
- **QR code join** — scan to open the player URL pre-filled with the join code
- **Solo mode** — every public deck can be played alone at any time, with a shared live leaderboard
- **LAN-first** — works fully offline, no internet required; deploy online with Vercel + Supabase
- **Claude Code plugin** — skills to plan and generate decks from your sources

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Bun 1.x |
| Language | TypeScript 5 (strict) |
| Frontend | Vue 3 + Vite 5 + Pinia + UnoCSS |
| Realtime | Bun native WebSocket |
| Quiz format | `.hashquiz.md` (Markdown + YAML frontmatter) |
| Monorepo | Bun workspaces |

## Development (from source)

```bash
git clone https://github.com/WhiteWoodTech/hashquiz.git
cd hashquiz
bun install
```

## Usage

### Start a game

The `dev` command boots the WS server **and** both Vite frontends in one shot. Pass the path to a `.hashquiz.md` file:

```bash
# Optional: clone the example decks (maxime-lenne/hashquiz-decks) into the untracked decks/ folder
bun run decks:clone

# Shortest form — uses the bun script
bun run dev tests/fixtures/demo.hashquiz.md

# Equivalent direct CLI call
bun run packages/server/src/cli.ts dev tests/fixtures/demo.hashquiz.md

# Override the WS / HTTP port (host and player apps stay on 3031 / 3032)
bun run dev decks/decks/tech-fundamentals/index.hashquiz.md --port 4040

# Pass a decks folder: it is the decks folder for solo mode, the room deck is its first deck by id
bun run dev decks

# With a file, --decks picks the solo decks folder (default in the monorepo: decks/, else tests/fixtures/;
# else the file's folder)
bun run dev tests/fixtures/demo.hashquiz.md --decks decks
```

This starts three servers simultaneously:

| Server | URL | Role |
|--------|-----|------|
| WS / HTTP | `ws://localhost:3030` | Game logic + join codes, local solo backend (`/solo/*`) |
| Host app | `http://localhost:3031` | Desktop dashboard |
| Player app | `http://localhost:3032` | Mobile client |

Open `http://localhost:3031` on the host machine. Players scan the QR code or navigate to the printed player URL
with the join code pre-filled.

> Editing the loaded `.hashquiz.md` file prints a hot-reload notice — restart the server to apply the change.

### Validate a quiz file

Quickly check syntax and structure without starting the game:

```bash
bun run packages/server/src/cli.ts check tests/fixtures/demo.hashquiz.md
```

Output: question count, theme, or a list of parsing errors with the offending question index.

### Build & test

```bash
bun test                  # Run all tests
bun run build             # Build every workspace package
bun run build:web         # Build only the host + player SPAs
bun run pack              # Stage the hashquiz npm package in pkg/
bun run build:edge        # Bundle the solo-submit Edge Function core (solo-core.js), edge scoring only
```

### Solo mode locally (no Supabase)

With the local transport (the default), `hashquiz dev` also serves solo mode: the Bun server on port 3030 stores
finished runs in SQLite (`.hashquiz/solo.db` in the working directory), rescores them itself against its decks
folder, and pushes live players and new runs over the existing WebSocket. The player home lists the decks with
`solo: true` (`tests/fixtures/demo.hashquiz.md` is one) and the player app reaches `http://<page hostname>:3030`.

Limits: the leaderboard exists only on the machine running `hashquiz dev` (add `.hashquiz/` to the
`.gitignore` of a decks repository), nothing is deployed online, and players must reach port 3030 of that
machine. A page served over https (a static deploy) cannot call it, so use the Supabase backend there.

### Solo mode with Supabase

Solo runs, the leaderboard and HashQuiz leads are stored in Supabase
(`packages/backend-supabase/supabase/migrations/`). Locally (Docker required):

```bash
bun run supabase:start                 # local Supabase; `supabase status --workdir packages/backend-supabase`
supabase db reset --workdir packages/backend-supabase   # apply the migrations
bun run build:edge                     # edge scoring only: bundle the Edge Function core
bun run supabase:functions             # edge scoring only; reads decks.json from HASHQUIZ_SITE_URL
```

For edge scoring, copy `packages/backend-supabase/supabase/functions/.env.example` to `.env.local` next to it:
`HASHQUIZ_SITE_URL=http://host.docker.internal:3032` points the function (in Docker) at the player dev server.

Run the apps with `VITE_TRANSPORT=supabase`, `VITE_SUPABASE_URL=http://127.0.0.1:54321` and the local anon key
(e.g. in an untracked `apps/player/.env.local` and `apps/host/.env.local`). `tests/fixtures/demo.hashquiz.md` is a
`solo: true` deck: the player home lists it and its card links to the quiz page `/quiz/<slug>`
(e.g. `/quiz/docker-fundamentals` for `decks/docker-fundamentals/index.hashquiz.md`).
The dev servers serve `/hashquiz-config.js` from these files too, so the apps follow them at runtime; a shell
`VITE_TRANSPORT=local` still wins. `bun run pack` ignores them: it builds the apps with a clean env (no
`VITE_*` / `HASHQUIZ_*`, `.env*` files skipped) and refuses to stage `pkg/` if a Supabase URL or key
is baked in. `VITE_SOLO_SCORING` (or `HASHQUIZ_SOLO_SCORING` for `hashquiz build`) picks `browser` (default) or `edge`
scoring; switching to `edge` also needs `update solo_settings set scoring_mode = 'edge'`. Production steps
(`hashquiz supabase deploy` or the manual `supabase` commands) are in [`docs/DEPLOY.md`](docs/DEPLOY.md).

## Decks

Decks live in their own repositories and use the published
[`hashquiz`](docs/PACKAGE.md) npm package (CLI + prebuilt host and player apps):

- [`maxime-lenne/hashquiz-decks`](https://github.com/maxime-lenne/hashquiz-decks): the public demo and
  example decks (GenAI introduction, tech fundamentals, AI dev), with a step-by-step Vercel + Supabase tutorial
- `WhiteWoodTech/hashquiz-trainings-decks` (private): the White Wood Tech training decks (agentic coding, cloud,
  GCP, MCP deep dive, observability)

The host app of this repository lists the untracked `decks/` folder (`bun run decks:clone` fills it with
`maxime-lenne/hashquiz-decks`), else [`tests/fixtures/`](tests/fixtures/); set `HASHQUIZ_DECKS_DIR`, relative to
the repo root, to list another folder. See [`docs/PACKAGE.md`](docs/PACKAGE.md) for
`hashquiz build` and the publishing steps in [`docs/DEPLOY.md`](docs/DEPLOY.md).

This repository only keeps the code: [`tests/fixtures/demo.hashquiz.md`](tests/fixtures/demo.hashquiz.md) is a
minimal `solo: true` deck used by the tests and the dev commands above. Example decks live in
[`maxime-lenne/hashquiz-decks`](https://github.com/maxime-lenne/hashquiz-decks).

### Authoring a new deck

Use the bundled Claude skills to scaffold a deck from scratch:

```text
/hashquiz:new           # Scaffold folder + frontmatter + assets/ + sources/
/hashquiz:plan          # Plan content from sources and generate plan.md
/hashquiz:create        # Generate questions in index.hashquiz.md from plan.md
```

Or write one by hand following the format below.

## Quiz File Format

```markdown
---
title: My Quiz
theme: dark
---

## Question text here

- [x] Correct answer
- [ ] Wrong answer A
- [ ] Wrong answer B
- [ ] Wrong answer C

> Optional explanation shown after reveal

---timer: 20
```

> **Each question must have exactly 4 choices** — the player UI is a 2×2 grid. Keep at least one
> distractor (so ≤3 correct answers per question). For multi-select, phrase as "select 2" or
> "select 3", never "select 4". **All 4 choices must look visually identical** (same markdown
> formatting, length and grammar) so the correct answer doesn't give itself away. See
> [`docs/TECHNICAL_GUIDE.md`](docs/TECHNICAL_GUIDE.md) and the `building-hashquiz-decks` skill.

## Repository Tooling

Built from [`github-repository-template`](https://github.com/WhiteWoodTech/github-repository-template): gitmoji
commits checked by commitlint (`bun run commit`), markdownlint and yamllint (`bun run lint`), Husky hooks,
semantic-release and GitHub settings as code. Commands, hooks and configuration files:
[`docs/REPOSITORY_TOOLING.md`](docs/REPOSITORY_TOOLING.md).

## Project Structure

```text
hashquiz/
├── packages/
│   ├── parser/           # @hashquiz/parser — .hashquiz.md → Quiz object
│   ├── core/             # @hashquiz/core — GameEngine, events, types
│   ├── backend-local/    # @hashquiz/backend-local — Bun WS transport, local solo backend (SQLite)
│   ├── backend-supabase/ # @hashquiz/backend-supabase — Supabase transport, solo API, Supabase project
│   ├── server/           # @hashquiz/server — Bun HTTP+WS server + CLI
│   ├── theme-default/    # @hashquiz/theme-default — CSS design tokens
│   └── ui/               # @hashquiz/ui — shared Vue 3 components
├── apps/
│   ├── host/             # Vue 3 SPA — port 3031
│   └── player/           # Vue 3 SPA — port 3032
└── tests/
    └── fixtures/
        └── demo.hashquiz.md  # Test fixture deck (`solo: true`)
```

See [`docs/PROJECT_STRUCTURE.md`](docs/PROJECT_STRUCTURE.md) for the full file map.

## Documentation

| File | Description |
|------|-------------|
| [`docs/AGENTS.md`](docs/AGENTS.md) | AI assistant guide and conventions |
| [`docs/TECHNICAL_GUIDE.md`](docs/TECHNICAL_GUIDE.md) | Architecture, WS protocol, scoring |
| [`docs/PROJECT_STRUCTURE.md`](docs/PROJECT_STRUCTURE.md) | Directory and file organization |
| [`docs/SCREEN_FLOW.md`](docs/SCREEN_FLOW.md) | Host and player screen flows |
| [`docs/COMPONENT_REFERENCE.md`](docs/COMPONENT_REFERENCE.md) | `@hashquiz/ui` component API |
| [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) | CSS tokens and design decisions |
| [`docs/FEATURES.md`](docs/FEATURES.md) | Feature list and roadmap |
| [`docs/TASKS.md`](docs/TASKS.md) | Task backlog |
| [`docs/LICENSING.md`](docs/LICENSING.md) | Licensing model and FAQ |
| [`docs/DOCKER.md`](docs/DOCKER.md) | Docker image: run a decks folder, QR code, tags |
| [`docs/TELEMETRY.md`](docs/TELEMETRY.md) | Opt-in anonymous telemetry: what is sent, how to turn it off |
| [`docs/REPOSITORY_TOOLING.md`](docs/REPOSITORY_TOOLING.md) | Commits, linting, hooks, release, config files |

## License

HashQuiz is **fair-code open-core**:

- **Format & tooling** (`@hashquiz/parser`, Claude skills, MCP) — MIT
- **Product** (engine, server, apps) — HashQuiz Sustainable Use License: free to self-host, including for paid
  trainings you deliver; reselling HashQuiz as a hosted service is not allowed
- **Pro / Enterprise** (`packages/ee/`) — HashQuiz Enterprise License, license key required in production

See [LICENSE.md](LICENSE.md) and the plain-language FAQ in [`docs/LICENSING.md`](docs/LICENSING.md).

## Author

**Maxime Lenne** — [maxime-lenne.fr](https://maxime-lenne.fr)
