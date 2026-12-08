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

To the HashQuiz Supabase project, table `public.telemetry_pings` (migration
`packages/backend-supabase/supabase/migrations/20261208010000_telemetry_pings.sql`): anyone can insert a row, nobody
can read the table with the public key. The endpoint is baked into the npm package and the image at release time
from the `TELEMETRY_URL` repository variable and the `TELEMETRY_KEY` secret (the project's public anon key).

`HASHQUIZ_TELEMETRY_URL` and `HASHQUIZ_TELEMETRY_KEY` override them, e.g. to send pings to your own Supabase project
after `hashquiz supabase deploy`. A build without an endpoint (from the sources, or a release made without the
variable) sends nothing even when telemetry is on.

## Why

HashQuiz is free to self-host. These counters are the only way to know whether people use it, which version, and in
which mode, to decide what to work on next.
