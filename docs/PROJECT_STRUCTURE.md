# Project Structure

Directory layout and file map for the HashQuiz monorepo.

---

## Directory Organization

```text
hashquiz/
├── apps/
│   ├── host/                        # Vue 3 SPA — host dashboard (port 3031)
│   │   ├── index.html
│   │   ├── public/                  # favicon.svg, favicon-32.png, apple-touch-icon.png
│   │   ├── package.json
│   │   ├── vite.config.ts
│   │   ├── uno.config.ts
│   │   └── src/
│   │       ├── main.ts
│   │       ├── App.vue
│   │       ├── config.ts            # Runtime config (/hashquiz-config.js or VITE_* env)
│   │       ├── decks.ts             # Loads decks.json (deck list) at startup
│   │       ├── stores/
│   │       │   └── game.ts          # Pinia store — HostPhase state machine
│   │       ├── components/
│   │       │   ├── DeckCard.vue     # Catalog card, "Jouer en solo" link on solo decks
│   │       │   └── FullscreenButton.vue # Fullscreen toggle (every host view fits 100vh)
│   │       ├── session/
│   │       │   ├── supabase-session.ts # Supabase Realtime session handler
│   │       │   └── join-code.ts     # Join code generation and validation
│   │       └── views/
│   │           ├── DeckSelectView.vue  # Quiz card grid, tag list and #/tag/<tag> page
│   │           ├── LobbyView.vue    # QR code + player constellation + Start button
│   │           ├── QuestionView.vue # Countdown + live answer count
│   │           ├── RevealView.vue   # Correct answers + score delta + vote particles
│   │           └── PodiumView.vue   # Animated podium + leaderboard
│   └── player/                      # Vue 3 SPA — player UI (port 3032)
│       ├── index.html
│       ├── public/                  # favicon.svg, favicon-32.png, apple-touch-icon.png
│       ├── package.json
│       ├── vite.config.ts
│       ├── uno.config.ts
│       └── src/
│           ├── main.ts
│           ├── App.vue
│           ├── config.ts            # Runtime config (/hashquiz-config.js or VITE_* env)
│           ├── route.ts             # Player routes (/, /quiz, /quiz/<slug>[/host|/solo], /tags[/<tag>]), legacy redirects
│           ├── stores/
│           │   ├── game.ts          # Pinia store — PlayerPhase state machine
│           │   └── solo.ts          # Pinia store — solo run (SoloPhase), leaderboard, live presence
│           ├── solo/                # Solo live mode (loaded on /quiz/<slug> pages only); backends live in @hashquiz/backend-*
│           │   ├── decks.ts         # Runtime deck list: /decks.json (cached), findDeck, loadSoloDecks
│           │   ├── share.ts         # End-screen share: text, deck link, share sheet or clipboard
│           │   ├── catalog.ts       # soloDecks filter
│           │   ├── deps.ts          # Picks the SoloBackend from the runtime transport (local or Supabase)
│           │   ├── format.ts        # Time formatting
│           │   └── solo.css
│           ├── links.ts             # GitHub repository and hashquiz.dev URLs
│           ├── host-link.ts         # Host app URL for « Créer un salon »
│           ├── components/
│           │   ├── AppHeader.vue    # Centered logo at the top (scrolls away), links to the player home
│           │   ├── AppFooter.vue    # Logo, then a muted « Made with ♥ and HashQuiz » (hashquiz.dev) + GitHub icon
│           │   ├── AppIcon.vue      # Small SVG icons (replay, home, share, github, star)
│           │   ├── SoloCatalog.vue  # « Choisissez un quiz » list of the solo view (lazy chunk), "Créer mes quiz en ligne" card first, « Coder et héberger mes propres quiz » card last
│           │   ├── SoloLeaderboard.vue # Live players + past runs
│           │   ├── ModeToggle.vue   # Solo / room switch (buttons on the home, links on a quiz page)
│           │   ├── RoomJoin.vue     # Room join form + « Créer un salon »
│           │   ├── QuizCard.vue     # Deck card linking to /quiz/<slug>
│           │   ├── TagList.vue      # Tag links (host look), optional « + N » to /tags
│           │   ├── CreateQuizCard.vue # "Créer mes quiz en ligne" teaser that opens LeadForm (gallery, end screen)
│           │   ├── CodeQuizCard.vue # Collapsed « Dès à présent : coder et héberger mes propres quiz » card, GitHub star button on click (gallery, end screen)
│           │   └── LeadForm.vue     # "Create my quiz" form: email, segment, consent
│           └── views/
│               ├── JoinView.vue     # Home (/ and /quiz): solo / room toggle, top tags + solo cards, or room join
│               ├── QuizView.vue     # /quiz/<slug>(/host): quiz card, solo / room toggle, solo intro or room join
│               ├── TagsView.vue     # /tags and /tags/<tag>
│               ├── LobbyView.vue    # Waiting room
│               ├── QuestionView.vue # Answer grid + countdown + verdict/rank after reveal
│               ├── SoloIntroView.vue    # Solo mode of a quiz page: pseudo + leaderboard
│               ├── SoloQuestionView.vue # Question and correction (solo)
│               ├── SoloEndView.vue      # Score, rank, leaderboard, HashQuiz form
│               ├── FeedbackView.vue # Unused (not imported; in the backlog for removal)
│               └── PodiumView.vue   # Final rank + score + animated podium
├── packages/
│   ├── parser/                      # @hashquiz/parser
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── src/
│   │   │   ├── index.ts             # parseQuizFile, validateQuiz
│   │   │   ├── types.ts             # Quiz, Question, Choice, ValidationResult
│   │   │   ├── split.ts             # Split markdown blocks on ---
│   │   │   ├── parse-meta.ts        # Parse YAML frontmatter
│   │   │   └── front-matter.ts      # gray-matter wrapper: YAML/JSON only, `---js` refused
│   │   └── tests/
│   │       └── parser.test.ts       # 13 tests
│   ├── core/                        # @hashquiz/core
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── src/
│   │   │   ├── index.ts             # Barrel export
│   │   │   ├── types.ts             # PlayerState, PublicPlayer, Score, PodiumEntry, QuestionPublic
│   │   │   ├── events.ts            # GameEvent discriminated union + GameEvents builder
│   │   │   ├── transport.ts         # IRealtimeTransport interface
│   │   │   ├── solo-backend.ts      # SoloBackend ports (SoloApiPort, SoloLivePort, Outcome, EMAIL_RE)
│   │   │   ├── solo-decks.ts        # `@hashquiz/core/solo-decks`: parseManifest, SoloDeckSource
│   │   │   ├── scoring.ts           # calcPoints(timeRemaining, isCorrect)
│   │   │   ├── selection.ts         # serveQuestions: shared question selection + choice shuffling
│   │   │   ├── quiz-format.ts       # quizFormat: deck size, random draw, one-shoot for QuizInfo
│   │   │   ├── solo.ts              # SoloSession: solo run state machine
│   │   │   ├── solo-verify.ts       # verifySoloRun (edge rescoring), compareRuns (leaderboard order)
│   │   │   ├── runtime-config.ts    # HashQuizRuntimeConfig: transport, Supabase, soloScoring, playerUrl
│   │   │   ├── decks.ts             # `@hashquiz/core/decks`: toDecks/fetchDecks (decks.json), deckVersion, deckInfo
│   │   │   └── game.ts              # GameEngine state machine
│   │   └── tests/
│   │       └── game.test.ts         # 14 tests
│   ├── backend-local/               # @hashquiz/backend-local
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts             # LocalTransport — Bun WS pub/sub
│   │       └── solo/                # Local solo backend
│   │           ├── protocol.ts      # WS messages + solo:<deckId> topic (browser-safe)
│   │           ├── client.ts        # createLocalSoloBackend (browser: fetch + WebSocket) — `./solo-client`
│   │           ├── store.ts         # SoloStore on bun:sqlite (.hashquiz/solo.db)
│   │           ├── server.ts        # createSoloHttpHandler, SoloPresenceHub (Bun)
│   │           └── server-entry.ts  # `./solo-server` barrel
│   ├── backend-supabase/            # @hashquiz/backend-supabase
│   │   ├── package.json
│   │   ├── src/
│   │   │   ├── index.ts             # SupabaseTransport
│   │   │   ├── solo/                # SoloApi, SoloLive, toSoloRunRow, createSupabaseSoloBackend
│   │   │   ├── edge/solo-core.ts    # Edge Function bundle entry (deck source, verifier, row mapping)
│   │   │   └── cli/                 # edge-bundle.ts (`build:edge` → functions/_shared/solo-core.js), deploy.ts (`hashquiz supabase deploy`)
│   │   └── supabase/                # Supabase CLI project (`--workdir packages/backend-supabase`)
│   │       ├── config.toml
│   │       ├── migrations/          # solo_runs, solo_answers, solo_settings, leads, RPCs
│   │       └── functions/
│   │           ├── .env.example     # HASHQUIZ_SITE_URL for `supabase:functions` (copy to .env.local)
│   │           └── solo-submit/index.ts # Edge Function: rescoring from the site's decks.json (edge mode)
│   ├── server/                      # @hashquiz/server
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── cli.ts               # CLI entry — `hashquiz dev | check | build | supabase deploy`
│   │       ├── server.ts            # HashQuizServer — Bun HTTP + WebSocket
│   │       ├── dev.ts               # devCommand — spawns Vite apps
│   │       └── telemetry.ts         # Opt-in anonymous usage counters (HASHQUIZ_TELEMETRY)
│   ├── theme-default/               # @hashquiz/theme-default (new look: Inter + IBM Plex Mono)
│   │   ├── package.json
│   │   ├── index.ts
│   │   └── styles/
│   │       └── vars.css             # --hq-* CSS custom properties
│   ├── theme-original/              # @hashquiz/theme-original (previous look: Syne), same variables
│   │   ├── package.json
│   │   ├── index.ts
│   │   └── styles/
│   │       └── vars.css
│   ├── ui/                          # @hashquiz/ui
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── styles/
│   │   │   └── base.css             # .hq-label and .hq-sr-only utilities
│   │   ├── tests/                   # theme parity, no hardcoded colors, fx layout/theme
│   │   └── src/
│   │       ├── index.ts             # Barrel export
│   │       ├── FxCountdown.vue      # Particle countdown ring
│   │       ├── FxLobby.vue          # Player constellation
│   │       ├── FxReveal.vue         # Vote particles falling into answer columns
│   │       ├── FxVerdict.vue        # Player verdict (check / cross particles)
│   │       ├── FxPodium.vue         # Animated top-3 podium
│   │       ├── FxFireworks.vue      # Podium fireworks alone (solo end screen)
│   │       ├── fx/                  # Canvas engine shared by the Fx components
│   │       │   ├── loop.ts          # rAF loop, reduced motion, visibility pause
│   │       │   ├── draw.ts          # Drawing primitives (dots, glow, dust)
│   │       │   ├── layout.ts        # Pure geometry (countdown, stacks, podium slots)
│   │       │   ├── theme.ts         # Reads --hq-* / --hq-fx-* from CSS
│   │       │   └── scenes/          # countdown, lobby, reveal, verdict, podium
│   │       ├── AnswerButton.vue     # Answer choice button (multi-state)
│   │       ├── PlayerList.vue       # Lobby player chips
│   │       ├── Podium.vue           # Ranked leaderboard list
│   │       ├── DifficultyBar.vue    # Difficulty distribution bar
│   │       ├── QuizInfoPanel.vue    # Quiz card: format labels, title, tags, stats
│   │       └── QrCode.vue           # QR code canvas (wraps `qrcode`)
│   └── ee/                          # Pro / Enterprise features (placeholder)
│       ├── LICENSE                  # HashQuiz Enterprise License
│       └── README.md                # Planned paid features and rules
├── scripts/
│   ├── pack.ts                      # Stages the hashquiz npm package in pkg/ (CLI, web apps, supabase project)
│   ├── pack-guard.ts                # Clean build env for pack; fails if pkg/web holds Supabase settings
│   └── tests/                       # pack-guard tests
├── tests/
│   └── fixtures/
│       └── demo.hashquiz.md         # Test fixture deck (`solo: true`), also the monorepo dev deck
├── Dockerfile                       # ghcr.io/whitewoodtech/hashquiz image (`hashquiz dev decks` in /data)
├── LICENSE.md                       # Licensing overview + HashQuiz Sustainable Use License
├── LICENSE_EE.md                    # HashQuiz Enterprise License
└── CLA.md                           # Contributor License Agreement
```

Licensing per directory is described in [`LICENSING.md`](./LICENSING.md): `packages/parser` and
`.claude/plugins/hashquiz` are MIT, `packages/ee` is Enterprise, everything else is fair-code.

---

## Key Files

| File | Purpose |
|------|---------|
| `package.json` (root) | Bun workspaces configuration |
| `vercel.json` | Vercel deployment configuration |
| `tsconfig.base.json` | Shared TypeScript strict config |
| `packages/core/src/types.ts` | Shared types: `PlayerState`, `Score`, `PodiumEntry` |
| `packages/core/src/events.ts` | `GameEvent` union + `GameEvents` builder |
| `packages/core/src/game.ts` | `GameEngine` — authoritative game state machine |
| `packages/backend-supabase/supabase/migrations/20261126090000_solo_live.sql` | Solo schema, RLS and RPCs |
| `packages/core/src/solo.ts` | `SoloSession` — solo run state machine |
| `packages/server/src/server.ts` | Bun HTTP+WS server, handles all WS messages |
| `packages/server/src/build.ts` | `hashquiz build`: static site = prebuilt apps + `host/decks.json` + `decks.json` (player) + `hashquiz-config.js` |
| `packages/server/src/web-assets.ts` | `collectDecks`: the deck id rule (path relative to the decks folder), shared by both apps and `hashquiz build` |
| `packages/server/src/telemetry.ts` | Opt-in anonymous counters of `hashquiz dev` (docs/TELEMETRY.md) |
| `packages/server/src/vite-plugin.ts` | Serves/emits `decks.json` and `hashquiz-config.js` for the Vite apps |
| `packages/core/src/runtime-config.ts` | Runtime settings read by both apps (transport, Supabase, solo scoring, player URL) |
| `packages/core/src/decks.ts` | Deck manifest parsing, `deckVersion` (content hash), `deckInfo` (card data) |
| `scripts/pack.ts` | Stages the `hashquiz` npm package in `pkg/` (see `docs/PACKAGE.md`) |
| `scripts/pack-guard.ts` | Clean env for the pack build; refuses a `pkg/web` with a baked Supabase URL / key |
| `packages/theme-default/styles/vars.css` | All `--hq-*` design tokens (same set in `theme-original`) |
| `packages/ui/styles/base.css` | `.hq-label` and `.hq-sr-only` utilities |
| `packages/ui/src/fx/` | Canvas engine behind the Fx components |

---

## Port Allocation

| Port | Process |
|------|---------|
| 3030 | Bun WS/HTTP server (game logic, local solo API) |
| 3031 | Vite — `apps/host` |
| 3032 | Vite — `apps/player` (binds `0.0.0.0` for LAN) |

---

## Build Output

In production (Vercel), the build output is `dist/`, containing the compiled frontends and static assets.

---

*Last updated: 2026-11-27*
