<template>
  <a class="quiz-card" :href="quizPath(slug)" :aria-label="`Voir le quiz : ${info.title}`" @click="followLink">
    <QuizInfoPanel :quiz-info="info" :play-count="playCount" compact hide-tag-count />
  </a>
</template>

<script setup lang="ts">
import { QuizInfoPanel } from '@hashquiz/ui'
import type { QuizInfo } from '@hashquiz/core'
import { followLink, quizPath } from '../route'

/** A deck card linking to its quiz page (home, catalogue, tag pages). */
defineProps<{ slug: string; info: QuizInfo; playCount?: number | undefined }>()
</script>

<style scoped>
.quiz-card {
  display: block;
  color: inherit;
  text-decoration: none;
  border-radius: var(--hq-radius);
}
.quiz-card :deep(.qip) { transition: border-color 0.15s, transform 0.12s steps(2), box-shadow 0.12s steps(2); }
.quiz-card:hover :deep(.qip) {
  border-color: var(--hq-accent);
  transform: translate(calc(var(--hq-pixel) * -1), calc(var(--hq-pixel) * -1));
  box-shadow: var(--hq-pixel) var(--hq-pixel) 0 var(--hq-accent-2);
}
.quiz-card:focus-visible { outline: 2px solid var(--hq-accent); outline-offset: 3px; }
@media (prefers-reduced-motion: reduce) {
  .quiz-card:hover :deep(.qip) { transform: none; }
}
</style>
