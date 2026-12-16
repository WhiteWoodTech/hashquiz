# Component Reference

Complete API reference for all components in `@hashquiz/ui`.

Import from the package barrel:

```typescript
import {
  BrandLogo, FxBackdrop, FxCountdown, FxHourglass, FxLobby, FxReveal, FxVerdict, FxPodium, FxFireworks,
  AnswerButton, PlayerList, Podium, QrCode, DifficultyBar, QuizInfoPanel,
} from '@hashquiz/ui'
```

---

## Fx components

Canvas scenes driven by the theme tokens (`--hq-*`, `--hq-fx-*`). The shared engine lives in
`packages/ui/src/fx/` (`loop.ts` render loop, `draw.ts` primitives, `layout.ts` pure geometry, `theme.ts`
token reader, `scenes/` one file per scene). Common behavior:

- `prefers-reduced-motion: reduce` — no particle movement; the final state fades in, information is identical
- The render loop pauses while the tab is hidden
- No color or font is hardcoded: everything is read from CSS variables
- The canvas is `aria-hidden`; the information is also available as DOM text (labels, `aria-label`, `.hq-sr-only`)
- Animations never block buttons or events

### FxCountdown

Particle ring that empties as time runs out. Replaces `TimerRing`.

| Prop | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `total` | `number` | yes | — | Total seconds for this question (a change rebuilds the ring) |
| `remaining` | `number` | yes | — | Seconds remaining |
| `size` | `'compact' \| 'large'` | no | `'compact'` | Compact (player) or large (host) |

```vue
<FxCountdown :total="question.timer" :remaining="remaining" size="large" />
```

Renders `role="timer"` with `aria-label="${remaining} seconds remaining"` and the whole seconds as text.
Up to one dot per second is lit; the `danger` modifier applies in the last 4 seconds.

### FxBackdrop

Full-viewport dust background, mounted once in each app's `App.vue` behind every screen (`position: fixed`, 100vw x
100dvh, `pointer-events: none`). It is the only source of dust: the other Fx scenes no longer draw their own. It reseeds
when the viewport size changes (fullscreen). No props.

### FxHourglass

Small canvas hourglass made of dots, used in the player waiting room: the grains fall from the top bulb through the
neck into the bottom one, the glass flips, and it loops. With reduced motion it is a static hourglass. `aria-hidden`,
no props. Geometry (`hourglassHalfWidth`, `hourglassSlots`) lives in `fx/layout.ts`.

### BrandLogo

The HashQuiz wordmark. By default fixed top left, grey and discreet (`--hq-text-muted`, opacity 0.7, like the host
fullscreen button): host lobby. `centered` renders a large accent wordmark in the page flow (host deck pages).
`inline` renders it in the flow, full colour, sized by its container: the player header and footer (`AppHeader.vue`,
`AppFooter.vue`, centered logos linking to the player home).

### FxLobby

Constellation of connected players: one dot per player, linked by lines; the most recent pseudos are labelled.
The host lobby mounts one instance per group of at most 12 players (random but stable sizes, `groupPlayers` in
`layout.ts`), alternating between its left and right side areas. Optional `spread` (default `0.05`) widens the spiral
for small groups.

| Prop | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `players` | `{ id: string; pseudo?: string }[]` | yes | — | One dot per entry (no pseudo: anonymous dot) |
| `highlightId` | `string` | no | — | Dot drawn in `--hq-accent` (the current player) |
| `labels` | `number` | no | `8` | Number of most recent pseudos labelled |
| `spread` | `number` | no | `0.05` | Spiral spread, relative to the smaller canvas side |

```vue
<FxLobby class="lobby__fx" :players="game.players" />
```

### FxReveal

Answer reveal: one particle per vote falls into its answer column and stacks, then the correct columns turn
`--hq-correct` while the others dim and percentages count up. Replaces `AnswerBarChart`.

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `choices` | `{ id: string; text: string }[]` | yes | Question choices (one column each) |
| `counts` | `Record<string, number>` | yes | Number of votes per choice id |
| `correctIds` | `string[]` | yes | Ids of correct answers |

Exposes `skip()` to jump to the final state. A change of `counts` or `correctIds` replays the sequence.
Column stacks shrink to fit the canvas, so 100 votes in one column stay on screen.

```vue
<FxReveal ref="fx" :choices="question.choices" :counts="game.choiceCounts" :correct-ids="game.correctIds" />
```

### FxVerdict

Verdict of the current player after the reveal: 13 glowing nodes converge onto a check in `--hq-correct`, joined
by thin constellation lines; or, when wrong or unanswered, they form a cross in `--hq-wrong` that cracks, its dots
falling onto an invisible floor where they pile up. The check loops (play, hold ~1.2 s, fade, replay). The cross lines
vanish when it shatters and return as the dots reassemble. The cross loop never fades: each iteration starts from the
dots lying on the floor, which rise back up to reassemble the cross, then crack and fall again.
With reduced motion the final shape is static.
The canvas is `aria-hidden`: the parent view renders the points and a screen-reader verdict (`.hq-sr-only`).

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `correct` | `boolean` | yes | Whether the player was right |
| `delta` | `number` | yes | Points gained this round |
| `answered` | `boolean` | yes | Whether the player answered at all |

```vue
<FxVerdict :correct="isCorrect" :delta="game.lastDelta" :answered="game.answered" />
```

### FxPodium

Animated podium of the top 3: columns of particles proportional to the scores, with name and score. Once the winner's
column has formed, a ring and burst celebrate them, then smaller fireworks (mostly white, sometimes `--hq-accent`) keep
popping above the podium every 0.8–1.6 s (at most 250 live sparks). No fireworks with reduced motion.

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `podium` | `PodiumEntry[]` | yes | Sorted ranking; only the first 3 are drawn |
| `highlightId` | `string` | no | Public alias (`PodiumEntry.playerId`) of the player highlighted in `--hq-accent`; if ranked below 3, their rank is shown |

```vue
<FxPodium :podium="game.podium" :highlight-id="game.selfId ?? undefined" />
```

### FxFireworks

The podium's fireworks without the podium (solo end screen): a full-size `--hq-accent` burst in the upper third, then
smaller ones every 0.8–1.6 s until `duration` seconds (default 10). Fixed full-viewport canvas at `z-index: -1`, so it
sits behind the content of the enclosing stacking context (the player `.app`). Burst logic shared with `FxPodium` in
`fx/fireworks.ts`. Nothing is drawn with reduced motion.

```vue
<FxFireworks />
```

---

## AnswerButton

Answer choice button with multiple visual states. Supports multi-select: remains clickable when `state === 'selected'`.

### Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `id` | `string` | yes | Choice identifier (e.g. `'a'`, `'b'`) |
| `text` | `string` | yes | Answer text to display |
| `state` | `'idle' \| 'selected' \| 'correct' \| 'wrong' \| 'disabled'` | yes | Visual state |
| `colorId` | `'a' \| 'b' \| 'c' \| 'd'` | yes | Color variant |

### Events

| Event | Payload | Description |
|-------|---------|-------------|
| `select` | `id: string` | Emitted when the button is clicked |

### States

| State | Visual | Interactive |
|-------|--------|-------------|
| `idle` | Default surface, hover shows border | Yes |
| `selected` | Colored border + tinted background | Yes (can deselect) |
| `correct` | Green border + tinted background | No |
| `wrong` | Red border + tinted background + opacity | No |
| `disabled` | Low opacity | No |

### Color Variants

| `colorId` | Color |
|-----------|-------|
| `a` | `var(--hq-choice-a)` |
| `b` | `var(--hq-choice-b)` |
| `c` | `var(--hq-choice-c)` |
| `d` | `var(--hq-choice-d)` |

### Usage

```vue
<AnswerButton
  v-for="(choice, i) in choices"
  :key="choice.id"
  :id="choice.id"
  :text="choice.text"
  :state="btnState(choice.id)"
  :colorId="(['a','b','c','d'] as const)[i]"
  @select="toggleChoice"
/>
```

---

## PlayerList

Displays a grid of player name chips. Used in the host lobby.

### Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `players` | `PublicPlayer[]` | yes | List of connected players |
| `align` | `'start' \| 'end'` | no | `'end'` right-aligns the chips and the empty text (host right side area) |

### Usage

```vue
<PlayerList :players="game.players" />
```

Shows « En attente de joueurs… » when the list is empty. Each chip displays the first letter of the pseudo as an avatar.

---

## Podium

Ranked leaderboard list with medal icons for top 3. Used in both host and player final screens.

### Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `podium` | `PodiumEntry[]` | yes | Sorted array of ranked entries |

Where `PodiumEntry` is:

```typescript
interface PodiumEntry {
  rank: number
  pseudo: string
  score: number
}
```

### Usage

```vue
<Podium :podium="game.podium" />
```

Top 3 rows have gold/silver/bronze border highlighting. Scores are formatted with `toLocaleString()`.

---

## QrCode

Canvas-based QR code generator. Used on the host lobby to display the player join URL.

### Props

| Prop | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `value` | `string` | yes | — | URL or string to encode |
| `size` | `number` | no | `200` | Canvas size in pixels |

### Usage

```vue
<QrCode :value="game.playerUrl" :size="220" />
```

Colors come from `--hq-qr-dark` (modules) and `--hq-qr-light` (background).

---

*Last updated: 2026-11-25*

---

## QuizInfoPanel

Quiz card: format labels, title, tags, description, metrics and difficulty bar (host lobby, deck grid, player lobby,
solo catalog and intro).

| Prop | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `quizInfo` | `QuizInfo` | yes | — | Card data (`deckInfo`, `buildQuizInfo` or the room's `quizMeta`) |
| `playerCount` | `number` | no | — | Shows a **players** metric |
| `playCount` | `number` | no | — | Shows a **plays** metric: finished solo runs on the deck (solo intro) |
| `compact` | `boolean` | no | `false` | Smaller type and spacing (phones, deck grid) |

- Labels row: `oneShoot` → accent badge **⚡ One shot** or **✏️ Editable answers**; `randomDraw` → outlined label
  **🎲 Random draw** (`max-questions`, `max-time` or `target-difficulty`: questions drawn from the deck) or
  **📋 Fixed list** (every question, in file order). Each is hidden when its field is absent.
- Questions metric: `totalQuestions`, followed by `/poolSize` when a game plays only part of the deck (e.g. `10/40`).
- `quizFormat(meta, poolSize)` (`@hashquiz/core`) fills `poolSize`, `randomDraw` and `oneShoot` for every builder.

---

## renderMarkdown

Not a component: `renderMarkdown(src?: string): string` turns Markdown (question explanations) into HTML that is
safe for `v-html`. `marked` (`breaks`, `gfm`) does the rendering and DOMPurify removes scripts, event handlers and
`javascript:` links. Without a DOM the text is escaped instead. Never pass `marked` output to `v-html` directly.

```vue
<div v-html="renderMarkdown(game.explanation)" />
```
