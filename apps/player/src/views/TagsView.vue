<template>
  <div class="tags-page">
    <!-- One tag -->
    <template v-if="slug !== undefined">
      <a class="tags-page__back" :href="TAGS_PATH" @click="followLink">← Tous les tags</a>
      <h1 class="tags-page__title hq-pixel"><span class="tags-page__hash">#</span>{{ label }}</h1>
      <p v-if="loading" class="tags-page__empty">Chargement des quiz…</p>
      <ul v-else-if="tagged.length" class="tags-page__grid">
        <li v-for="d in tagged" :key="d.id"><QuizCard :slug="d.slug" :info="deckInfo(d)" /></li>
      </ul>
      <p v-else class="tags-page__empty">Aucun quiz avec le tag « {{ label }} ».</p>
    </template>

    <!-- Every tag -->
    <template v-else>
      <a class="tags-page__back" :href="CATALOG_PATH" @click="followLink">← Tous les quiz</a>
      <h1 class="tags-page__title hq-pixel">Tags</h1>
      <p v-if="loading" class="tags-page__empty">Chargement des tags…</p>
      <p v-else-if="loadError" class="tags-page__empty">Impossible de charger les quiz.</p>
      <TagList v-else-if="tags.length" :tags="tags" />
      <p v-else class="tags-page__empty">Aucun tag pour l'instant.</p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watchEffect } from 'vue'
import { deckInfo, decksForTag, tagCounts, tagForSlug, type LoadedDeck } from '@hashquiz/core/decks'
import { CATALOG_PATH, followLink, TAGS_PATH } from '../route'
import { loadDecks } from '../solo/decks'
import QuizCard from '../components/QuizCard.vue'
import TagList from '../components/TagList.vue'

/** `/tags` (every tag, most used first) and `/tags/<slug>` (every quiz of a tag), in the look of the host tag pages. */
const props = defineProps<{ slug?: string }>()

const decks = shallowRef<LoadedDeck[]>([])
const loading = ref(true)
const loadError = ref(false)
onMounted(async () => {
  try {
    decks.value = await loadDecks()
  } catch (e) {
    console.error('Quiz list unavailable:', e)
    loadError.value = true
  } finally {
    loading.value = false
  }
})

const tags = computed(() => tagCounts(decks.value))
const tag = computed(() => (props.slug !== undefined ? tagForSlug(decks.value, props.slug) : undefined))
const label = computed(() => tag.value ?? props.slug ?? '')
const tagged = computed(() => (tag.value ? decksForTag(decks.value, tag.value) : []))

watchEffect(() => {
  document.title = props.slug !== undefined ? `#${label.value} · HashQuiz` : 'Tags · HashQuiz'
})
</script>

<style scoped>
.tags-page { display: flex; flex-direction: column; gap: 1.25rem; padding-top: 0.5rem; }
.tags-page__title { margin: 0; text-align: center; font-size: 1.6rem; }
.tags-page__hash { color: var(--hq-accent); margin-right: 0.1em; }
.tags-page__back { align-self: flex-start; color: var(--hq-text-muted); text-decoration: none; font-size: 0.95rem; }
.tags-page__back:hover, .tags-page__back:focus-visible { color: var(--hq-text); text-decoration: underline; }
.tags-page__grid { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.75rem; }
.tags-page__empty { text-align: center; color: var(--hq-text-muted); margin: 0; }
</style>
