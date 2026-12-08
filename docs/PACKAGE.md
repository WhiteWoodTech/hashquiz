# hashquiz

Real-time multiplayer quiz (a Kahoot alternative) driven by Markdown decks.
This package ships the `hashquiz` CLI and the prebuilt host and player web apps,
so a repository only needs its decks.

Requires [Bun](https://bun.sh) 1.1 or later.

## Install

```bash
bun add -d hashquiz@beta   # prereleases until 1.0.0
```

## Decks repository layout

```text
decks/
  my-deck/
    index.hashquiz.md
package.json
vercel.json
```

Format reference: [deck format](https://github.com/WhiteWoodTech/hashquiz/blob/develop/docs/TECHNICAL_GUIDE.md).

## Commands

```bash
hashquiz check decks/my-deck/index.hashquiz.md   # validate one deck
hashquiz dev decks/my-deck/index.hashquiz.md     # local game: host :3031/host/, players :3032
hashquiz dev decks                            # same, a folder: solo decks folder, room deck = first deck by id
hashquiz build decks --out dist               # static site with every deck under decks/
hashquiz build decks --public public          # same, with extra files copied to the site root
hashquiz supabase deploy --project <ref>      # solo backend on a Supabase project
```

`build` validates every `*.hashquiz.md` under the folder, copies the apps and
writes `host/decks.json` (host deck list), the same `decks.json` at the root
(player solo decks) and `hashquiz-config.js`. It reads the deployment settings
from the environment:

| Variable | Value |
| --- | --- |
| `HASHQUIZ_TRANSPORT` | `supabase` for a hosted game (default `local`) |
| `HASHQUIZ_SUPABASE_URL` | Supabase project URL |
| `HASHQUIZ_SUPABASE_ANON_KEY` | Supabase anon public key |
| `HASHQUIZ_SOLO_SCORING` | Solo run scoring: `browser` (default) or `edge` |
| `HASHQUIZ_PLAYER_URL` | Optional player URL for the host's solo links (default: same origin) |
| `HASHQUIZ_SITE_URL` | Public URL of the site (e.g. `https://hashquiz.ai`): canonical, `og:url`, absolute `og:image`, sitemap line of `robots.txt` |
| `HASHQUIZ_LANG` | `<html lang>` of the player page, e.g. `fr` (default `en`) |
| `HASHQUIZ_INDEXABLE` | `true` lets search engines index the player pages: the home, `/quiz`, `/quiz/<slug>`, `/tags` and `/tags/<tag>` (default: `noindex`) |
| `HASHQUIZ_HOST_INDEXABLE` | `true` lets search engines index the host pages `/host/` and `/host/tag/<tag>` (default: `noindex`) |

`dev` reads `HASHQUIZ_PUBLIC_HOST` (address put in the QR code, for a container or a machine with several
networks) and `HASHQUIZ_TELEMETRY`: telemetry is **off by default**, `1` sends anonymous counters only (version, live
games, solo runs, distinct players; never names, e-mails or deck content). Details:
[TELEMETRY.md](https://github.com/WhiteWoodTech/hashquiz/blob/develop/docs/TELEMETRY.md).

The same CLI ships as a Docker image, `ghcr.io/whitewoodtech/hashquiz`
([DOCKER.md](https://github.com/WhiteWoodTech/hashquiz/blob/develop/docs/DOCKER.md)).

### Search engines and link previews

The player page ships a description, Open Graph tags and a 1200×630 `og.png`, a web app manifest and its icons.
`build` also writes a `robots.txt` that keeps `/host` out of search engines, except its list and tag pages with
`HASHQUIZ_HOST_INDEXABLE=true` (`Allow: /host/$`, `Allow: /host/tag/`; the app's scripts stay disallowed, so crawlers
index the static HTML).

The host list `/host/` and the host tag pages `/host/tag/<tag>` (`host/tag/<slug>/index.html`, slug as in the
catalogue: `Gen AI` → `gen-ai`) carry their title, description and the deck titles and descriptions in the HTML,
readable without JavaScript; never a question. Tag pages are files, so the links open on any static host without a
rewrite rule. They are `noindex` unless `HASHQUIZ_HOST_INDEXABLE=true`; game screens are states of the same app, never
pages of their own. Old `/host/#/tag/<tag>` links are rewritten in place.

With `HASHQUIZ_SITE_URL` set, `build` writes a `sitemap.xml` of the indexable pages: the home, the quiz and tag
pages with `HASHQUIZ_INDEXABLE=true`, the host pages with `HASHQUIZ_HOST_INDEXABLE=true`.

Files in `public/` (or the folder given with `--public`) are copied to the site root last, so a decks repository
can add `llms.txt` or `sitemap.xml`, or replace `og.png` and `robots.txt`. The `Sitemap:` line of the generated
`robots.txt` appears when there is a `sitemap.xml` (generated or in `public/`) and `HASHQUIZ_SITE_URL` is set.

### Quiz pages

`build` writes one file per player page, so every link opens on any static host without a rewrite rule. Each one
carries its title, description, canonical link and links in the HTML, readable by search engines and AI assistants
without JavaScript; the app replaces that content once started.

| Path | Content |
| --- | --- |
| `/` | The home: solo / room toggle, the solo quiz cards, then the 20 most used tags (« + N » links to `/tags`) |
| `/quiz` | Same page with every quiz, solo or not, and no tag list |
| `/quiz/<slug>` | One quiz in the look of the solo intro, with a solo / room toggle: solo (default, `solo: true` decks) shows the pseudo form and the leaderboard |
| `/quiz/<slug>/host` | Same page in room mode: the join form and « Créer un salon », which opens `/host/?quiz=<slug>` (the host starts that quiz's room) |
| `/quiz/<slug>/solo` | The solo run (noindex, canonical to the quiz page; reopening it goes back to the quiz page) |
| `/tags` | Every tag, most used first |
| `/tags/<tag>` | Every quiz carrying a tag |
| `/solo/<slug>`, `/quiz/tag/<tag>/` | Redirects to `/quiz/<slug>` and `/tags/<tag>` (older URLs) |
| `/404.html` | Not-found page (noindex) |

No page shows a question or an answer. The pages carry JSON-LD (`ItemList`, `Quiz`, `BreadcrumbList`).
The slug comes from the deck folder (`decks/docker-basics/index.hashquiz.md` → `docker-basics`); a nested slug never
ends with `solo` or `host`. Labels are in French when `HASHQUIZ_LANG` starts with `fr`, in English otherwise.
`HASHQUIZ_CATALOG` is gone: the separate catalogue pages are replaced by these pages.

Background: [SEO audit](https://github.com/WhiteWoodTech/hashquiz/blob/develop/docs/SEO_AUDIT.md).

### Theme

A `public/theme.css` restyles the site without forking the engine: `build` (and `dev` from the package) links it
last in the player and host pages, so a `:root` block there overrides the `--hq-*` tokens (colors, fonts, radii,
offset shadows, particles). Replace `favicon.svg` (and `favicon-32.png`, `apple-touch-icon.png`) the same way.
Token list: [design system](https://github.com/WhiteWoodTech/hashquiz/blob/develop/docs/DESIGN_SYSTEM.md#deck-repository-theme).

```css
/* public/theme.css */
@import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap');
:root {
  --hq-bg: #1a1e1f;
  --hq-accent: #5c7063;
  --hq-font-display: 'Roboto', system-ui, sans-serif;
}
```

The `VITE_*` names (`VITE_TRANSPORT`, …) are accepted too. The prebuilt apps carry no
settings of their own: whatever `hashquiz-config.js` says (including `local` and `browser`) is what they use.

Decks with `solo: true` in their frontmatter can also be played alone from
the player app. `hashquiz dev` serves solo on its own (port 3030): runs are stored in `.hashquiz/solo.db` of
the working directory (add `.hashquiz/` to `.gitignore`) and rescored by the server. The leaderboard exists only
on the machine running the server and the players must reach its port 3030, so it does not work for an https
static deploy (on an `https:` page the apps hide local solo). If `.hashquiz/solo.db` cannot be opened, the
server warns and runs rooms without solo. When a deck changes during a run, the score is not stored and the end
screen offers « Rejouer » with the new version. With `--decks <dir>` and a file, the solo decks come from that
folder. For a hosted site use the Supabase backend (see the hashquiz `docs/DEPLOY.md`).

## Deploy the solo backend on Supabase

The package ships the Supabase project (`supabase/`: migrations, the `solo-submit` Edge Function and its
prebuilt core). After `hashquiz build`, deploy it with:

```bash
HASHQUIZ_SITE_URL=https://<domain> hashquiz supabase deploy --project <project-ref> [--dry-run]
```

It stages the project in a temp folder and runs `supabase link`, `supabase db push --remote`,
`supabase functions deploy solo-submit` and `supabase secrets set HASHQUIZ_SITE_URL=…`, stopping at the first
failure. The function reads `<HASHQUIZ_SITE_URL>/decks.json` at runtime, so deck changes need no redeploy.
`--site-url <url>` overrides `HASHQUIZ_SITE_URL` (an http(s) URL). It needs the
[Supabase CLI](https://supabase.com/docs/guides/cli) on `PATH` (or `SUPABASE_BIN`), plus
`SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD` in the environment (CI secrets). `--dry-run` prints the
steps without running them. The command never changes `solo_settings`: switching to edge scoring means setting
`HASHQUIZ_SOLO_SCORING=edge` for `hashquiz build` **and** running
`update solo_settings set scoring_mode = 'edge'` once.

Typical CI of a decks repository (secrets `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `HASHQUIZ_SITE_URL`):

```bash
hashquiz build decks --out dist
hashquiz supabase deploy --project <project-ref>
```

## Deploy on Vercel

`package.json`:

```json
{
  "scripts": { "build": "hashquiz build decks --out dist" },
  "devDependencies": { "hashquiz": "^1.0.0-beta.2" }
}
```

`vercel.json`:

```json
{
  "buildCommand": "bun run build",
  "outputDirectory": "dist",
  "framework": null,
  "rewrites": [
    { "source": "/host", "destination": "/host/index.html" },
    { "source": "/host/(.*)", "destination": "/host/$1" },
    { "source": "/((?!host/|host$).*)", "destination": "/$1" }
  ]
}
```

Set the three variables above in the Vercel project, then:

- `https://<domain>/` is the player join page
- `https://<domain>/host` is the host dashboard
