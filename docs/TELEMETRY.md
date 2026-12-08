# Telemetry

`hashquiz dev` (npm package and Docker image) can send anonymous usage counters. It is **off by default**: nothing
is sent unless you turn it on.

## Turn it on or off

```bash
HASHQUIZ_TELEMETRY=1 bunx hashquiz@beta dev decks          # on
docker run -e HASHQUIZ_TELEMETRY=1 ... ghcr.io/whitewoodtech/hashquiz
```

`1`, `true`, `on` and `yes` turn it on. Any other value, or no variable, keeps it off. When it is on, the CLI says
so at start-up. Stopping the variable is enough to stop every ping.

## What is sent

One ping at start-up, then at most one every 6 hours and one when the server stops, only when something happened:

| Field | Example | Meaning |
|---|---|---|
| `event` | `start`, `periodic`, `stop` | Why the ping is sent |
| `version` | `1.0.0-beta.17` | HashQuiz version (`dev` from the sources) |
| `runtime` | `npm`, `docker`, `source` | How HashQuiz runs |
| `os` | `linux`, `darwin`, `win32` | Operating system family |
| `live_sessions` | `2` | Live games started since the last ping |
| `solo_sessions` | `5` | Solo runs finished since the last ping |
| `unique_players` | `31` | Distinct players since the last ping |

Players are counted with the random id their browser makes for a game or a solo run. The ids stay in memory to be
counted; only the number leaves the machine.

**Never sent:** player ids, pseudos, e-mail addresses, answers, scores, deck names or contents, file paths, host
names, IP addresses (the receiving table does not store them) or any id of your installation.

A ping that fails (offline room, blocked network) is dropped, never retried, and never slows the game.

## Where pings go

To `https://hashquiz.dev/api/telemetry`, a Cloudflare Worker of
[hashquiz-community-website](https://github.com/WhiteWoodTech/hashquiz-community-website) (`src/worker/telemetry.ts`).
It keeps the fields above only, refuses anything else, and inserts the row into the `public.telemetry_pings` table of
the HashQuiz Supabase project (migration `packages/backend-supabase/supabase/migrations/20261208010000_telemetry_pings.sql`).
The caller's IP address is neither stored nor logged. The CLI holds no key.

`HASHQUIZ_TELEMETRY_URL` sends the pings to another endpoint that accepts the same JSON body, e.g. your own.

## Why

HashQuiz is free to self-host. These counters are the only way to know whether people use it, which version, and in
which mode, to decide what to work on next.
