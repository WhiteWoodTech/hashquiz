# Tasks

Project task backlog for HashQuiz.

---

## In Progress

*(None currently)*

### Persistence Postgres ou pur Realtime éphémère ?

1. Pur Realtime (éphémère)
Aucune table Postgres. Tout passe par les channels Realtime + presence. Si l'hôte recharge la page, la partie est perdue.
Setup minimal, parfait pour MVP.
**→ Option retenue pour le MVP actuel** (cf. [`DEPLOY.md`](DEPLOY.md)).

2. Tables minimales (rooms + games)
   Persiste : `rooms(code, host_id, created_at)`, `games(id, room_id, started_at, ended_at)`,
   `final_scores(game_id, player_name, score)`.
   Permet historique et leaderboards persistants. Pas de reconnexion mid-game.
3. Tables complètes (avec reconnexion)
   Toutes les tables : rooms, games, players, questions_state, answers. Permet reconnexion mid-game (joueur ou hôte).
   Plus de travail, RLS plus complexe.

Y a t'il un pb de divulgation des réponses au autres (WS) ?

- Salon asynchrone (date de fin, code privé, classement partagé) : réutilisera le stockage du solo live
  (`room_id` nullable sur `solo_runs`)

---

## Backlog

### SEO and GEO (see [`SEO_AUDIT.md`](SEO_AUDIT.md))

Deployment settings (domains, Vercel variables, Search Console) and the static site are tracked in
`WhiteWoodTech/hashquiz-trainings-decks`, file `docs/SEO_STATIC_SITE.md`.

- [ ] Move the player screen from `/` to `/join` once the landing page serves the root (P2.11)
- [ ] Quiz details page (every question, answer and explanation) for signed-in hosts only: never public, never
      indexed (P2.9, parked 2026-11-28)
- [ ] Sample questions on the public quiz page, excluded from the questions drawn for a game (P2.9, parked)
- [ ] Priority 3 items worth doing in this repository: per-deck OG image (P3.7), lighter host bundle (P3.6)

### Licensing (fair-code open-core)

- [ ] Legal review of `LICENSE.md`, `LICENSE_EE.md` and `CLA.md`
- [ ] Decide the licensor entity and transfer the IP to the company before fundraising
- [ ] Implement offline license key verification in `packages/ee/` (signed file, public key)
- [ ] Add extension points in core/server/apps for `@hashquiz/ee` features
- [ ] Set up a CLA bot on pull requests

- [ ] Série en cours (streak) : calculer dans `@hashquiz/core` le nombre de bonnes réponses consécutives par joueur,
      l'envoyer dans `answer_revealed` et l'afficher sur l'écran verdict joueur
- [ ] Dépassements au classement : envoyer le rang précédent et le nouveau rang de chaque joueur
      (`answer_revealed` ou nouvel événement), puis ajouter un écran classement animé entre deux questions côté animateur
      (qui passe devant qui) et l'écart avec le joueur devant côté répondant
- [ ] Aprés le podium, nouvelle page métrics avec un encart de métrics Global :
  - nb total bonne réponse
  - pourcentage bonne réponse
  - temps moyen réponse
  - bonne réponse le plus rapide (head shoot avec pseudo et position)
  - total temps de réponse le plus long (escargot, avec pseudo et position)
- [ ] Ajouter dans la page métrics, des métrics par personne : nb bonne réponse, pourcentage bonne réponse,
      temps moyen réponse, temps le plus rapide
- [ ] génération résultat et métrics en fichier json téléchargeable
- [ ] l'affichage des choix sort en markdown brut et n'est pas formaté avec gras et autres...
- [ ] Maximum de longueurs des choix / réponses à mettre dans la skills (éviter le débordement sur mobile surtout).
- [ ] Dans l'écran des réponses, mets les lettres des bonnes réponses en vert
- [ ] Passe la liste des réponses (bonne ou mauvaise) au dessus de chaque barre de progression (total réponses)
      en gardant en vert les bonnes et enlève les de l'encart avec l'explication
- [ ] Sur la base des corrections précédentes. Améliore le cli check : 4 réponses maximum,
      check là où la bonne réponse saute aux yeux (formatage asymétrique)
- [ ] Supprimer `FeedbackView.vue` (non importé)
- [ ] Plein écran : fallback `webkitRequestFullscreen` (Safari desktop)
- [ ] Classement (PlayerList) : défilement interne au-delà de ~50 joueurs ; pseudos récents parfois sous les
      panneaux latéraux du lobby
- [ ] Révélation : explication longue limitée à 40vh avec défilement sur projecteur

### Phase 3 — Cloud / Supabase

| # | Task | Description |
|---|------|-------------|
| 1 | Supabase schema | Only if persistence is needed: migrations for `quizzes`, `game_sessions`, `game_players`, `game_answers` |
| ~~2~~ | ~~`@hashquiz/backend-supabase`~~ | ✅ Done: `IRealtimeTransport` on Supabase Realtime Broadcast + presence |
| 3 | Host auth | Magic link login via Supabase Auth |
| 4 | Quiz persistence | Save/load quizzes tied to host account |
| 5 | `hashquiz upload` CLI | Upload a `.hashquiz.md` file to Supabase |
| ~~6~~ | ~~Vercel deployment~~ | ✅ Done: `vercel.json` + env vars, see [`DEPLOY.md`](DEPLOY.md) |
| 7 | Cloud E2E test | Full game flow via Supabase transport |

### Phase 4 — Slidev Addon

| # | Task | Description |
|---|------|-------------|
| 8 | `slidev-addon-hashquiz` scaffold | Package setup, register Vue component |
| 9 | `<HashQuizEmbed>` component | QR code + live answer overlay on slide |
| 10 | Presenter controls | Host controls in Slidev presenter notes panel |
| 11 | Answer animation | Player answers animate as overlay on slide |

### Improvements

| # | Task | Description |
|---|------|-------------|
| 12 | Hot reload | Reload quiz without restarting server on `.hashquiz.md` change |
| 13 | Question types | Add `type: multiple` explicit support + display hint |
| 14 | Leaderboard between questions | Show top 5 snapshot between question and next question |
| 15 | Timer sync | Broadcast `timer_tick` events for host/player sync |
| 17 | Theming | Add `@hashquiz/theme-dark` and `@hashquiz/theme-minimal` variants |

---

## Completed

- [x] Docker image `ghcr.io/whitewoodtech/hashquiz` (local room mode on a mounted decks folder,
      `HASHQUIZ_PUBLIC_HOST` for the QR code, published by the release workflow) and opt-in anonymous telemetry
      (`HASHQUIZ_TELEMETRY`, `telemetry_pings` table); see [`DOCKER.md`](DOCKER.md) and [`TELEMETRY.md`](TELEMETRY.md)
- [x] Unified quiz navigation: one page per quiz `/quiz/<slug>` (solo intro look, solo / room toggle, solo run on
      `/quiz/<slug>/solo`, room join on `/quiz/<slug>/host`, « Créer un salon » → `/host/?quiz=<slug>`), `/quiz` with
      the home's look, top 20 tags on the home, `/tags` and `/tags/<tag>`; the violet catalogue and
      `HASHQUIZ_CATALOG` are gone, `/solo/<slug>` and `/quiz/tag/<tag>/` redirect
- [x] `HASHQUIZ_HOST_INDEXABLE` for the host pages, `HASHQUIZ_INDEXABLE` for the player pages only; `/quiz` lists
      every quiz without tags, the home's tags move below the quiz list
- [x] Indexable host list and tag pages: `/host/tag/<slug>` instead of `#/tag/<tag>`, static HTML for `/host/` and
      each tag written by `hashquiz build` (indexable with `HASHQUIZ_INDEXABLE=true`), generated `sitemap.xml`
- [x] SEO phase 1 and public quiz catalogue (`hashquiz@1.0.0-beta.7`): meta tags, manifest, OG image, `noindex`
      on the host, `robots.txt`, `HASHQUIZ_SITE_URL` / `HASHQUIZ_LANG` / `HASHQUIZ_INDEXABLE` / `HASHQUIZ_CATALOG`,
      `--public`, `/quiz/` pages with JSON-LD, `404.html` and `sitemap.xml` (#55, #57)
- [x] Backend plugins : `@hashquiz/backend-local` / `@hashquiz/backend-supabase` derrière les ports de `@hashquiz/core`
      (`SoloBackend`), solo local sur `hashquiz dev` (SQLite `.hashquiz/solo.db`, rescoring serveur, présence WS),
      Edge Function qui lit `decks.json` depuis `HASHQUIZ_SITE_URL`, commande `hashquiz supabase deploy`, projet
      Supabase livré dans le paquet npm
- [x] Solo live : quiz jouable seul depuis le catalogue (`solo: true`), correction après chaque réponse,
      temps total, classement partagé par quiz (joueurs en cours + runs terminés), stockage Supabase
      (`solo_runs`, `solo_answers`), scoring navigateur ou Edge Function (`soloScoring` de la config runtime),
      formulaire d'intérêt HashQuiz (`leads`), decks lus au runtime depuis `decks.json` (comme l'hôte)
- [x] Revoir l'index avec une grille de card (même design que le reste, et card proche type QuizInfoPanel)
      des différents quizz, avec titre, description, tags, max-questions et target-difficulty
      (+ section de tags cliquables et page `#/tag/<tag>`).
- [x] Agrandir le qr code
- [x] version sur mobile agencer les questions les une en dessous des autres (laisser tels quels sur  desktop)
- [x] vérifier le randomize les propositions a, b, c, d → si quizz fait plusieurs fois ca tourne
- [x] La réponse ne doit pas sauter au yeux visuelement (la seul avec parenthèse, gras, italique...)
  et doit être au même niveau que les autres
- [x] lors de l'affichage l'Explication de la correction en markdown brut et pas formaté avec gras et autres...
- [x] lors de l'appuie sur join Game d'un participant, il y a un message d'erreur qui dit
  no code found for this code
- [x] Dans l'affichage de la réponse Pour les listes de plusieurs réponses (multi select)
  les affifcher avec un retour à la ligne entre chaque

### Phase 2 — Vue Apps

- [x] `@hashquiz/theme-default` — CSS tokens (`--hq-*`)
- [x] `@hashquiz/ui` — `TimerRing`, `AnswerButton`, `AnswerBarChart`, `PlayerList`, `Podium`, `QrCode`
- [x] `apps/host` — Lobby, Question, Reveal, Podium views
- [x] `apps/player` — Join, Lobby, Question, Feedback, Podium views
- [x] Multi-select answers with auto-submit at timer expiry
- [x] `hashquiz dev` spawns Vite host (3031) + player (3032) apps
- [x] `choiceCounts` in `answer_revealed` for host bar chart
- [x] `playerUrl` in `host_connected` for QR code
- [x] Socket identity guard (prevents stale WS close resetting phase)
- [x] Fix: `TimerRing` `aria-label` binding (`:aria-label` dynamic binding)
- [x] Fix: `AnswerButton` multi-select (selected state remains interactive)
- [x] Fix: RevealView score delta zero shown as muted instead of green
- [x] Fx animations (`FxCountdown`, `FxLobby`, `FxReveal`, `FxVerdict`, `FxPodium`), two themes, host fullscreen

### Phase 1 — Core Engine

- [x] Initialize monorepo (`hashquiz/` with Bun workspaces)
- [x] `@hashquiz/parser` — `parseQuizFile()` + `validateQuiz()` + 13 tests
- [x] `@hashquiz/core` — `GameEngine`, `GameEvent`, `IRealtimeTransport`, scoring + 14 tests
- [x] `@hashquiz/backend-local` — `LocalTransport` (Bun WS pub/sub)
- [x] `@hashquiz/server` — Bun HTTP+WS server + `hashquiz dev | check` CLI
- [x] `tests/fixtures/demo.hashquiz.md` — sample quiz (test fixture)

---

*Last updated: 2026-11-27*
