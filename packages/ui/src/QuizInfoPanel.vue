<template>
  <div :class="['qip', { 'qip--compact': compact, 'qip--full-text': fullDescription }]">
    <div v-if="quizInfo.oneShoot !== undefined || quizInfo.randomDraw !== undefined" class="qip__labels">
      <span v-if="quizInfo.oneShoot !== undefined" class="qip__badge">
        {{ quizInfo.oneShoot ? '⚡ Réponse unique' : '✏️ Réponses modifiables' }}
      </span>
      <span v-if="quizInfo.randomDraw !== undefined" class="qip__label">
        {{ quizInfo.randomDraw ? '🎲 Tirage aléatoire' : '📋 Liste fixe' }}
      </span>
    </div>

    <div class="qip__header">
      <h2 class="qip__title">{{ quizInfo.title }}</h2>
      <span
        v-if="quizInfo.targetDifficulty"
        :class="['qip__target-badge', `qip__target-badge--${quizInfo.targetDifficulty}`]"
      >🎯 {{ DIFFICULTY_LABELS[quizInfo.targetDifficulty] }}</span>
    </div>

    <div class="qip__content">
      <div v-if="quizInfo.tags.length" class="qip__tags">
        <template v-if="tagHref">
          <a
            v-for="tag in quizInfo.tags"
            :key="tag"
            class="qip__tag qip__tag--link"
            :href="tagHref(tag)"
            @click="emit('tagClick', $event)"
          >{{ tag }}</a>
        </template>
        <template v-else>
          <span v-for="tag in quizInfo.tags" :key="tag" class="qip__tag">{{ tag }}</span>
        </template>
      </div>
      <p v-if="quizInfo.description" class="qip__description">
        {{ quizInfo.description }}
      </p>
    </div>

    <div class="qip__metrics">
      <div class="qip__metric">
        <strong>{{ quizInfo.totalQuestions }}<small v-if="drawnFrom">/{{ drawnFrom }}</small></strong>
        <span>questions</span>
      </div>
      <div v-if="quizInfo.tags.length && !hideTagCount" class="qip__metric">
        <strong>{{ quizInfo.tags.length }}</strong>
        <span>tags</span>
      </div>
      <div v-if="playCount !== undefined" class="qip__metric">
        <strong>{{ playCount }}</strong>
        <span>participants</span>
      </div>
      <div v-if="playerCount !== undefined" class="qip__metric">
        <strong>{{ playerCount }}</strong>
        <span>joueurs</span>
      </div>
    </div>

    <div v-if="records?.length" class="qip__metrics">
      <div v-for="r in records" :key="r.label" class="qip__metric">
        <strong>{{ r.value }}</strong>
        <span>{{ r.label }}</span>
        <em v-if="r.by" class="qip__metric-by">{{ r.by }}</em>
      </div>
    </div>

    <DifficultyBar :distribution="quizInfo.difficultyDistribution" />
  </div>
</template>

<script setup lang="ts">
import type { QuizInfo } from '@hashquiz/core'
import { computed } from 'vue'
import DifficultyBar from './DifficultyBar.vue'

const props = defineProps<{
  quizInfo: QuizInfo
  playerCount?: number | undefined
  /** Finished solo runs on this deck. */
  playCount?: number | undefined
  /** Smaller type and spacing (phones, deck grid). */
  compact?: boolean
  /** Hides the tag count metric (quiz lists: the tags are right above). */
  hideTagCount?: boolean
  /** Shows the whole description, even when compact (a quiz's own page). */
  fullDescription?: boolean
  /** A second row of figures, e.g. the solo records (« meilleur score », « plus rapide »), with who holds them. */
  records?: { value: string; label: string; by?: string }[] | undefined
  /** Makes the tags links (never inside a card that is itself a link). */
  tagHref?: (tag: string) => string
}>()
const emit = defineEmits<{ tagClick: [event: MouseEvent] }>()

const DIFFICULTY_LABELS: Record<NonNullable<QuizInfo['targetDifficulty']>, string> = {
  easy: 'FACILE',
  medium: 'MOYEN',
  hard: 'DIFFICILE',
}

/** Deck size, shown as "10/40" when a game plays only part of the deck. */
const drawnFrom = computed(() => {
  const pool = props.quizInfo.poolSize
  return pool !== undefined && pool > props.quizInfo.totalQuestions ? pool : null
})
</script>

<style scoped>
.qip {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.25rem;
  min-width: 0;
  background: color-mix(in srgb, var(--hq-surface) 82%, transparent);
  border: 1px solid var(--hq-border);
  border-radius: var(--hq-radius);
  backdrop-filter: blur(6px);
}
.qip--compact { gap: 0.75rem; padding: 1rem; }
.qip--compact .qip__title { font-size: 1.5rem; overflow-wrap: anywhere; }
.qip--compact .qip__description {
  font-size: 1rem;
  display: -webkit-box;
  -webkit-line-clamp: 4;
  line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.qip--compact.qip--full-text .qip__description { display: block; -webkit-line-clamp: none; line-clamp: none; overflow: visible; }
.qip--compact .qip__badge { font-size: 0.75rem; }
.qip--compact .qip__metrics { gap: 0.5rem; }
.qip--compact .qip__metric { min-width: 0; flex: 1 1 0; padding: 0.4rem 0.5rem; }
.qip--compact .qip__metric strong { font-size: 1.4rem; }
.qip--compact .qip__metric strong small { font-size: 0.6em; color: var(--hq-text-muted); }
.qip__metric span { font-size: 0.75rem; }
.qip--compact .qip__tag { font-size: 0.75rem; }

.qip__labels { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
.qip__label {
  font-family: var(--hq-font-label);
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  padding: 0.25rem 0.7rem;
  border: 1px solid var(--hq-border);
  border-radius: var(--hq-radius-sm);
  color: var(--hq-text-muted);
}
.qip--compact .qip__label { font-size: 0.75rem; }
.qip__badge {
  display: inline-block;
  background: var(--hq-accent);
  box-shadow: calc(var(--hq-pixel) * 0.75) calc(var(--hq-pixel) * 0.75) 0 var(--hq-accent-2);
  color: var(--hq-text);
  font-family: var(--hq-font-label);
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  padding: 0.3rem 0.75rem;
  border-radius: var(--hq-radius-sm);
}

.qip__header { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.75rem; }
.qip__title { font-family: var(--hq-font-pixel); font-size: 3rem; font-weight: 700; margin: 0; color: var(--hq-text); }

.qip__content { display: flex; flex-direction: column; gap: 0; }
.qip__tags { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-bottom: 0.5rem; }
.qip__tag {
  background: var(--hq-surface);
  border: 1px solid var(--hq-border);
  border-radius: var(--hq-radius-sm);
  padding: 0.2rem 0.55rem;
  font-size: 0.875rem;
  color: var(--hq-text-muted);
}
.qip__tag--link { text-decoration: none; }
.qip__tag--link:hover { border-color: var(--hq-accent); color: var(--hq-text); }
.qip__tag--link:focus-visible { outline: 2px solid var(--hq-accent); outline-offset: 2px; }
.qip__description { margin: 0; color: var(--hq-text-muted); font-size: 1.25rem; line-height: 1.5; }

.qip__target-badge {
  flex-shrink: 0;
  padding: 0.3rem 0.75rem;
  border-radius: var(--hq-radius-sm);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.05em;
}
.qip__target-badge--easy   { background: color-mix(in srgb, var(--hq-correct) 15%, transparent); color: var(--hq-correct); }
.qip__target-badge--medium { background: color-mix(in srgb, var(--hq-warn)    15%, transparent); color: var(--hq-warn); }
.qip__target-badge--hard   { background: color-mix(in srgb, var(--hq-wrong)   15%, transparent); color: var(--hq-wrong); }

.qip__metrics { display: flex; gap: 1rem; justify-content: center; }
.qip__metric {
  display: flex; flex-direction: column; align-items: center;
  background: var(--hq-surface);
  border: 1px solid var(--hq-border);
  border-radius: var(--hq-radius-sm);
  padding: 0.5rem 1rem;
  min-width: 70px;
}
.qip__metric strong { font-family: var(--hq-font-pixel); font-size: 2rem; font-weight: 700; color: var(--hq-figure); line-height: 1; }
.qip__metric-by {
  font-style: normal; font-size: 0.8rem; color: var(--hq-text); margin-top: 0.2rem;
  max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.qip__metric span { font-size: 0.875rem; color: var(--hq-text-muted); margin-top: 0.15rem; text-align: center; line-height: 1.2; }
</style>
