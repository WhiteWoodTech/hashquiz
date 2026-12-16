# Screen Flow

Host and player application screen flows driven by WebSocket events.

---

## Host App

**Tech:** Vue 3 SPA at `http://localhost:3031`

```
HostPhase: 'connecting' → 'lobby' → 'question' → 'revealed' → 'finished' (→ 'lobby' via Rejouer, → 'deck-select' via Menu)
```

### Screen Transitions

| Phase | Trigger | View | Actions |
|-------|---------|------|---------|
| `deck-select` | Initial load without a server, or **🏠 Menu** on the podium | `DeckSelectView` | Grid of quiz cards (`QuizInfoPanel`) and a tag list; a card starts the deck. Tag pages live at `/host/tag/<slug>` (history routing, in-app navigation; slug as in the catalogue, `Gen AI` → `gen-ai`): same page design, cards filtered to the tag, back link to the list. `hashquiz build` writes the list and a static `host/tag/<slug>/index.html` per tag with title, description and deck list in the HTML (indexable with `HASHQUIZ_INDEXABLE=true`); old `#/tag/<tag>` links are rewritten in place. Backdrop fixed, HashQuiz logo centered |
| `connecting` | Initial load / WS close or error | "Connecting…" spinner | — |
| `lobby` | `host_connected` or `game_reset` received | `LobbyView` | One centered column that scrolls over two screens: the quiz card, vertically centered (first screen), then join link + join code, QR code, player count and Start button. Grey HashQuiz logo fixed top left. Several constellations (`FxLobby`, 12 players max each) fill the left and right side areas, with the `PlayerList` name lists at the bottom of each side |
| `question` | `question_started` received | `QuestionView` | Countdown (`FxCountdown`), answer count, Reveal |
| `revealed` | `answer_revealed` received | `RevealView` | Vote particles (`FxReveal`), score deltas, Next button |
| `finished` | `game_ended` received | `PodiumView` | Animated podium (`FxPodium`), full leaderboard, **🔁 Rejouer** button (sends `host_reset`) and, without a local server (Supabase mode), **🏠 Menu** beside it: leaves the room (players keep their podium) and goes back to `DeckSelectView` |

### Fullscreen

Every host view fits `100vw × 100vh` with no page scroll (landscape, 1080p and above). A **Fullscreen** button
(`apps/host/src/components/FullscreenButton.vue`) sits in the top-right corner of every phase and calls
`requestFullscreen()` on the document; it disappears while the page is fullscreen and comes back on exit. It is
hidden when the browser does not support the Fullscreen API.

### Host Flow Diagram

```
[Open http://localhost:3031]
        │
        ▼
  ┌─────────────┐
  │ Connecting… │  ◄── WS close/error resets here
  └──────┬──────┘
         │ host_connected
         ▼
  ┌─────────────┐
  │  LobbyView  │  Shows QR code, join code, live player list
  │             │  Players join: player_joined events update list
  └──────┬──────┘
         │ [Start Game] → sends host_start
         │ ◄── question_started
         ▼
  ┌──────────────────┐
  │  QuestionView    │  Countdown ring counts down
  │                  │  answer_submitted events show live count
  └──────┬───────────┘
         │ [Reveal] → sends host_reveal
         │ ◄── answer_revealed
         ▼
  ┌──────────────────┐
  │  RevealView      │  Correct answers highlighted
  │                  │  Vote particles + score delta per player
  └──────┬───────────┘
         │ [Next] → sends host_next
         │ ◄── question_started (loop) OR game_ended (last Q)
         ▼
  ┌──────────────────┐
  │  PodiumView      │  Final scores, top 3 medals
  └──────┬───────────┘
         │ [🔁 Rejouer] → sends host_reset
         │ ◄── game_reset: same room/code, same players, scores 0
         ▼
     LobbyView (Start Game runs a fresh game)

     PodiumView ── [🏠 Menu] (Supabase mode) → leaves the room → DeckSelectView
```

---

## Player App

**Tech:** Vue 3 SPA at `http://localhost:3032` (mobile-first)

```
PlayerPhase: 'join' → 'lobby' → 'question' → 'podium' (→ 'lobby' on game_reset)
```

Every player screen starts with a centered HashQuiz logo (`AppHeader`, in the page flow so it scrolls away and leaves
the screen to the question) that links to the home `/` (in-app; no effect during a hosted game, already on `/`). The
home and the solo screens end with a footer (`AppFooter`): the logo (same link), then a muted line « Made with ♥ and
HashQuiz » (link to hashquiz.dev) and a GitHub icon, lighter on hover.

### Screen Transitions

| Phase | Trigger | View | Actions |
|-------|---------|------|---------|
| `join` | Initial load on `/` or `/quiz` | `JoinView` | A toggle at the top (`ModeToggle`) switches between **Jouer en solo** (default) and **Rejoindre un salon** (default when the URL has `?code=`, the only view when solo is unavailable). Solo: « Choisissez un quiz » and the solo decks of the runtime `decks.json` (`SoloCatalog`, lazy-loaded chunk; hidden while loading, on error or without decks), each card links to the quiz page `/quiz/<slug>` (in-app navigation, no page load), has no tag count metric and shows the « participants » count of a solo deck once fetched (one request per deck after the cards are shown, never blocking them), the collapsed « Créer mes quiz en ligne » card comes first and the collapsed « Coder et héberger mes propres quiz » card last; below the list, the 20 most used tags (`TagList`, host look, each links to `/tags/<tag>`; « + N » links to `/tags`). On `/quiz` the list holds every deck, solo or not, and no tags. Salon (`RoomJoin`): a sentence explaining host and players, join code, pseudo and email, then **Créer un salon** linking to the host app (`/host/`, or `:3031/host/` from the player dev port) |
| `join` | `/quiz/<slug>`, `/quiz/<slug>/host` | `QuizView` | The quiz page, in the look of the solo intro: the toggle as links (**Jouer en solo** → `/quiz/<slug>`, **Rejoindre un salon** → `/quiz/<slug>/host`; only the room mode for a non-solo deck or without a solo backend), the quiz card, then the solo intro (pseudo, **Commencer** → `/quiz/<slug>/solo`, leaderboard) or the room join form, whose **Créer un salon** opens `/host/?quiz=<slug>` (the host starts that quiz's room at once). Unknown slug: « Ce quiz n'existe pas, ou plus. » and a link to `/quiz` |
| `join` | `/tags`, `/tags/<tag>` | `TagsView` | Host tag-page look: every tag with its count, most used first; or `#tag` and every quiz carrying it (all decks, solo or not), each card links to `/quiz/<slug>` |
| `lobby` | `player_joined` (own join confirmed), or `game_reset` from the podium | `LobbyView` | Quiz card (same look as the host lobby, compact on phones), dot hourglass (`FxHourglass`) with « En attente de l’animateur… », and the room constellation (`FxLobby`) |
| `question` | `question_started` received | `QuestionView` | Answer grid + countdown; once `answer_revealed` arrives, a result block replaces the countdown at the top (verdict constellation, total score, rank, points gained, speed); no tinted background, the shared `FxBackdrop` dust stays |
| `podium` | `game_ended` received | `PodiumView` | Final rank + score, animated podium (`FxPodium`) |

### Player Flow Diagram

```
[Open http://localhost:3032?code=XXXXXX]
        │
        ▼
  ┌─────────────┐
  │  JoinView   │  Pre-filled join code (from ?code= query param)
  │             │  Enter pseudo + email → [Join]
  └──────┬──────┘
         │ sends player_join → WS upgrade with ?code=
         │ ◄── player_joined (own confirmation)
         ▼
  ┌─────────────┐
  │  LobbyView  │  « En attente de l’animateur… » + player count
  └──────┬──────┘
         │ ◄── question_started
         ▼
  ┌──────────────────────────────────────┐
  │  QuestionView                        │
  │                                      │
  │  ┌──A──┐  ┌──B──┐                   │
  │  │     │  │     │  Toggle to select  │
  │  └─────┘  └─────┘                   │
  │  ┌──C──┐  ┌──D──┐                   │
  │  │     │  │     │  Multi-select OK   │
  │  └─────┘  └─────┘                   │
  │                                      │
  │  Countdown ring (FxCountdown)        │
  │  Timer = 0 → auto-submit + disable   │
  └──────┬───────────────────────────────┘
         │ timer expires → submitAnswer([...selected], lastPressMs)
         │ ◄── answer_revealed: correct answers highlighted, verdict
         │     (FxVerdict) + points + rank ("3e / 12") shown below
         │ ◄── question_started (loop) OR game_ended
         ▼
  ┌──────────────────┐
  │  PodiumView      │  Final rank + score
  └──────┬───────────┘
         │ ◄── game_reset (host pressed Rejouer): back to LobbyView,
         │     same identity, no code re-entry; session kept so a reload rejoins
         ▼
     LobbyView
```

### Rank

After each reveal the store computes the player's rank with `rankOf(scores, selfId)` from `@hashquiz/core`
(returns `{ rank, total }` or `null`; `selfId` is the player's public alias, from `joined` or the snapshot)
and exposes it as `rank` / `playerTotal`. The question view shows it as `3e / 12`.

---

## Player App — Solo

**Tech:** same SPA (history routing, `apps/player/src/route.ts`): the intro is the solo mode of the quiz page
`/quiz/<slug>`, the run plays on `/quiz/<slug>/solo`. The slug is the deck folder path without `index.hashquiz.md`,
made URL-safe and unique (`deckSlugs` in `@hashquiz/core/decks`; a nested slug never ends with `solo` or `host`);
runs and leaderboards stay keyed by the manifest id. `hashquiz build` writes every page as a file (see
docs/PACKAGE.md), so the paths open on any static host without a rewrite rule. Leaving the run page (back button,
another page) abandons the run; opening `/quiz/<slug>/solo` without a run in progress (reload, shared link) goes
back to the quiz page. Older links are rewritten in place: `/solo/<slug>` and `#/solo/<deck id>` → `/quiz/<slug>`,
`/quiz/tag/<tag>/` → `/tags/<tag>`. Entered from the cards of the home, the tag pages, or the « Jouer en solo »
link on host deck cards.
Solo runs on the backend of the runtime `transport`: the `hashquiz dev` server in local mode (SQLite,
port 3030), Supabase otherwise; no host, no join code. The hosted-room phases above are unchanged.

```
SoloPhase: 'loading' → 'unavailable' | 'intro' → 'question' → 'revealed' → ('question' …) → 'end' (→ 'question' via Rejouer, → player home via Menu)
```

### Screen Transitions

| Phase | Trigger | View | Actions |
|-------|---------|------|---------|
| `loading` | Path `/quiz/<slug>`, while the deck list (`/decks.json`) loads | `QuizView` › `SoloIntroView` | « Chargement du quiz… » |
| `unavailable` | Deck list load error, or no question served (e.g. a `max-time` budget no question fits), or the presence channel cannot open (a non-solo deck or no solo backend shows the room mode instead) | `QuizView` › `SoloIntroView` | Short "quiz not available" message |
| `intro` | Path `/quiz/<slug>` on a solo deck | `QuizView` › `SoloIntroView` | Quiz card (with the « participants » count, the deck's finished runs; its tags link to `/tags/<tag>`, full description, and once runs exist a second row with « meilleur score » and « plus rapide », each with the holder's pseudo; the fastest finish among the leaderboard's 20 best runs), pseudo field (no email), **Commencer** (→ `/quiz/<slug>/solo`), leaderboard (`SoloLeaderboard`: live players "en cours" + past runs) |
| `question` | Start, or **Suivant** | `SoloQuestionView` | Answer grid + countdown (the question `timer`); **Valider** makes the answer final when it is not a one-tap case |
| `revealed` | Final answer or timeout | `SoloQuestionView` | Correction (verdict, correct answers, explanation, points, running score, place among the players in progress: « 2e sur 3 joueurs en cours », by current score, ties shared), live players on this quiz, **Suivant** (no auto-advance) |
| `end` | Last correction passed | `SoloEndView` | Fireworks behind the page (`FxFireworks`, about 10 s), score, total time, rank, three small icon buttons: **Rejouer** (↻, new run, new row), **Accueil** (🏠, the main one, larger and filled: back to the player home `/`, `JoinView` + solo list) and **Partager** (native share sheet with score, rank and the quiz page link; otherwise copies them to the clipboard, « Lien copié ! »), full leaderboard with own row highlighted, the « Créer mes quiz en ligne » card of the home (opens `LeadForm`: SaaS coming soon, creation already possible with the GitHub library) and a « Dès à présent : coder et héberger mes propres quiz » card, collapsed the same way (text and GitHub star button on click) |

### Solo Flow Diagram

```
[Open /quiz/<slug>] → [Commencer] → /quiz/<slug>/solo
        │
        ▼
  ┌──────────────┐
  │ SoloIntro    │  Pseudo + [Commencer], leaderboard (live + past)
  └──────┬───────┘
         │ presence on solo:<deckId>
         ▼
  ┌──────────────┐
  │ question     │  Countdown from the question timer
  └──────┬───────┘
         │ answer or timeout
         ▼
  ┌──────────────┐
  │ revealed     │  Correction + points + live players; [Suivant]
  └──────┬───────┘
         │ [Suivant] → next question (loop) OR end
         ▼
  ┌──────────────┐
  │ SoloEnd      │  Run saved (local server, RPC or Edge Function), score, time, rank,
  │              │  [↻] [🏠] [Partager], leaderboard, « Créer mes quiz en ligne », « Coder et héberger mes quiz »
  └──────────────┘
         │ [🏠] or header logo → / → JoinView (solo list)
```

### Answer finality

- `single` + `one-shoot: true`: the tap is final.
- `multiple` + `one-shoot: true`: **Valider** is final.
- `one-shoot: false` (any type): choices stay editable until **Valider**; on timeout the last selection counts.

### Total time and persistence

Total time = sum of the answer times, each capped at the question timer (a timeout counts as the full timer);
correction time is excluded and is the leaderboard tie-break. Leaving mid-run abandons it: nothing is stored.
A run is written once, at the end. Pseudo only, no email on runs.

---

## Multi-Select Answer Logic

1. Player taps answer buttons to toggle selection (any number of choices)
2. Buttons remain interactive until timer reaches 0
3. Timer reaches 0:
   - All buttons disabled immediately
   - If anything selected → auto-submit `{ choiceIds: [...selected], answerTimeMs: lastPressElapsed }`
   - If nothing selected → no submit sent, "No answer submitted" shown
4. `lastPressElapsed` = time elapsed since question start when the last button was pressed (used for scoring)

---

*Last updated: 2026-11-27*
