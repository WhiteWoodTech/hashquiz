<template>
  <section v-if="decks.length" class="solo-catalog" aria-labelledby="solo-catalog-title">
    <h2 id="solo-catalog-title" class="solo-catalog__title">Choisissez un quiz</h2>
    <ul class="solo-catalog__list">
      <li>
        <CreateQuizCard source="gallery" />
      </li>
      <li v-for="deck in decks" :key="deck.id">
        <QuizCard :slug="deck.slug" :info="deck.info" :play-count="counts[deck.id]" />
      </li>
      <li>
        <CodeQuizCard />
      </li>
    </ul>
    <nav v-if="!all && tags.length" class="solo-catalog__tags" aria-label="Tags">
      <h3 class="solo-catalog__title">Tags</h3>
      <TagList :tags="tags" :limit="TOP_TAGS" />
    </nav>
  </section>
</template>

<script setup lang="ts">
import { onMounted, reactive, shallowRef } from 'vue'
import { soloAvailable, type QuizInfo } from '@hashquiz/core'
import { deckInfo, tagCounts, type TagCount } from '@hashquiz/core/decks'
import { loadDecks } from '../solo/decks'
import { soloDecks } from '../solo/catalog'
import { loadSoloDeps } from '../solo/load-deps'
import { fetchPlayCounts } from '../solo/play-counts'
import { soloBackend } from '../stores/solo'
import { config } from '../config'
import CodeQuizCard from './CodeQuizCard.vue'
import CreateQuizCard from './CreateQuizCard.vue'
import QuizCard from './QuizCard.vue'
import TagList from './TagList.vue'

/**
 * The quiz cards: the solo decks on the home, followed by its 20 most used tags (« + N » links to `/tags`);
 * every deck, solo or not, and no tags on `/quiz` (`all`).
 */
const props = defineProps<{ all?: boolean }>()
const TOP_TAGS = 20

// Filled once decks.json is loaded; the section stays hidden while loading, on error or without decks to show.
// The tags count every deck (a tag page lists them all).
const decks = shallowRef<{ id: string; slug: string; info: QuizInfo }[]>([])
const tags = shallowRef<TagCount[]>([])
/** Played solo runs per deck id, filled after the cards are shown (one request per solo deck). */
const counts = reactive<Record<string, number>>({})
onMounted(async () => {
  try {
    const all = await loadDecks()
    tags.value = tagCounts(all)
    decks.value = (props.all ? all : soloDecks(all)).map(d => ({ id: d.id, slug: d.slug, info: deckInfo(d) }))
    void loadPlayCounts(soloDecks(all).map(d => d.id).filter(id => decks.value.some(d => d.id === id)))
  } catch (e) {
    console.error('Solo quizzes unavailable:', e)
  }
})

/** Counts only exist for solo decks on a site with a solo backend; they never hold back the cards. */
async function loadPlayCounts(ids: string[]): Promise<void> {
  if (!ids.length || !soloAvailable(config)) return
  await loadSoloDeps()
  const api = soloBackend()?.api
  if (api) await fetchPlayCounts(ids, id => api.fetchCount(id), (id, n) => { counts[id] = n })
}
</script>

<style scoped>
.solo-catalog { width: 100%; }
.solo-catalog__title {
  margin: 0 0 1rem;
  font-size: 1rem;
  font-weight: 600;
  text-align: center;
  color: var(--hq-text-muted);
}
.solo-catalog__tags { margin-top: 2rem; }
.solo-catalog__list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.75rem; }
</style>
