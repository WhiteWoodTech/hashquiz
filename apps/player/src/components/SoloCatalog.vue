<template>
  <section v-if="decks.length" class="solo-catalog" aria-labelledby="solo-catalog-title">
    <h2 id="solo-catalog-title" class="solo-catalog__title">Ou jouez en solo</h2>
    <ul class="solo-catalog__list">
      <li>
        <LeadForm v-if="createOpen" source="gallery" />
        <button
          v-else
          type="button"
          class="solo-catalog__create"
          :aria-expanded="createOpen"
          @click="createOpen = true"
        >
          <span class="solo-catalog__create-badge">Bientôt</span>
          <span class="solo-catalog__create-title">Créer mon quiz</span>
          <span class="solo-catalog__create-skeleton" aria-hidden="true"><i /><i /><i /></span>
        </button>
      </li>
      <li v-for="deck in decks" :key="deck.id">
        <a
          class="solo-catalog__card"
          :href="soloPath(deck.slug)"
          @click="followLink"
          :aria-label="`Jouer en solo : ${deck.info.title}`"
        >
          <QuizInfoPanel :quiz-info="deck.info" compact />
        </a>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue'
import { QuizInfoPanel } from '@hashquiz/ui'
import type { QuizInfo } from '@hashquiz/core'
import { deckInfo } from '@hashquiz/core/decks'
import { loadSoloDecks } from '../solo/decks'
import { followLink, soloPath } from '../solo/route'
import LeadForm from './LeadForm.vue'

// "Create my quiz" card, first in the gallery: opens the lead form (cloud creation is not available yet).
const createOpen = ref(false)

// Filled once decks.json is loaded; the section stays hidden while loading, on error or without solo decks.
const decks = shallowRef<{ id: string; slug: string; info: QuizInfo }[]>([])
onMounted(async () => {
  try {
    decks.value = (await loadSoloDecks()).map(d => ({ id: d.id, slug: d.slug, info: deckInfo(d) }))
  } catch (e) {
    console.error('Solo quizzes unavailable:', e)
  }
})
</script>

<style scoped>
.solo-catalog { width: 100%; margin-top: 2.5rem; }
.solo-catalog__title {
  margin: 0 0 1rem;
  font-size: 1rem;
  font-weight: 600;
  text-align: center;
  color: var(--hq-text-muted);
}
.solo-catalog__list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.75rem; }
.solo-catalog__card {
  display: block;
  color: inherit;
  text-decoration: none;
  border-radius: var(--hq-radius);
}
.solo-catalog__card :deep(.qip) { transition: border-color 0.15s, transform 0.12s steps(2), box-shadow 0.12s steps(2); }
.solo-catalog__card:hover :deep(.qip) {
  border-color: var(--hq-accent);
  transform: translate(calc(var(--hq-pixel) * -1), calc(var(--hq-pixel) * -1));
  box-shadow: var(--hq-pixel) var(--hq-pixel) 0 var(--hq-accent-2);
}
.solo-catalog__card:focus-visible { outline: 2px solid var(--hq-accent); outline-offset: 3px; }
.solo-catalog__create {
  width: 100%; display: flex; flex-direction: column; align-items: flex-start; gap: 0.5rem;
  padding: 1rem; font: inherit; color: var(--hq-text); text-align: left; cursor: pointer;
  background: var(--hq-surface); border: 1px dashed var(--hq-border); border-radius: var(--hq-radius);
  transition: border-color 0.15s;
}
.solo-catalog__create:hover { border-color: var(--hq-accent); }
.solo-catalog__create:focus-visible { outline: 2px solid var(--hq-accent); outline-offset: 3px; }
.solo-catalog__create-badge {
  font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em;
  padding: 0.1rem 0.4rem; background: var(--hq-accent); color: var(--hq-text); border-radius: 2px;
}
.solo-catalog__create-title { font-size: 1.05rem; font-weight: 600; }
.solo-catalog__create-skeleton { display: flex; flex-direction: column; gap: 0.35rem; width: 100%; }
.solo-catalog__create-skeleton i { display: block; height: 0.5rem; background: var(--hq-border); border-radius: 2px; }
.solo-catalog__create-skeleton i:nth-child(2) { width: 80%; }
.solo-catalog__create-skeleton i:nth-child(3) { width: 55%; }
@media (prefers-reduced-motion: reduce) {
  .solo-catalog__card:hover :deep(.qip) { transform: none; }
}
</style>
