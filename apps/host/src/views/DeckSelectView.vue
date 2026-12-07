<template>
  <div class="decks">
    <div class="decks__inner">
      <BrandLogo centered class="decks__logo" />

      <!-- Tag page -->
      <template v-if="route.kind === 'tag'">
        <a class="decks__back" :href="base" @click="go($event, base)">← All quizzes</a>
        <h1 class="decks__title hq-pixel"><span class="decks__hash">#</span>{{ tagLabel }}</h1>
        <p v-if="loading" class="decks__empty">Loading quizzes…</p>
        <ul v-else-if="tagDecks.length" class="decks__grid">
          <DeckCard v-for="deck in tagDecks" :key="deck.id" :deck="deck" :solo-href="soloHref(deck)" @pick="pick" />
        </ul>
        <p v-else class="decks__empty">No quiz with the tag “{{ tagLabel }}”.</p>
      </template>

      <!-- Full list -->
      <template v-else>
        <h1 class="decks__title hq-pixel">Pick a quiz</h1>
        <p v-if="loading" class="decks__empty">Loading quizzes…</p>
        <p v-else-if="loadError" class="decks__empty">Could not load the quiz list: {{ loadError }}</p>
        <ul v-else-if="decks.length" class="decks__grid">
          <DeckCard v-for="deck in decks" :key="deck.id" :deck="deck" :solo-href="soloHref(deck)" @pick="pick" />
        </ul>
        <p v-else class="decks__empty">No decks found. Add <code>.hashquiz.md</code> files to your decks folder.</p>

        <section v-if="tags.length" class="decks__tags" aria-labelledby="decks-tags">
          <h2 id="decks-tags" class="decks__heading hq-label">Tags</h2>
          <ul class="decks__taglist">
            <li v-for="t in tags" :key="t.tag">
              <a class="decks__tag" :href="tagPath(t.tag, base)" @click="go($event, tagPath(t.tag, base))">
                {{ t.tag }} <span class="decks__tag-count">{{ t.count }}</span>
              </a>
            </li>
          </ul>
        </section>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import { soloAvailable } from '@hashquiz/core'
import { BrandLogo } from '@hashquiz/ui'
import { useGameStore } from '../stores/game'
import { config } from '../config'
import { loadDecks, type BundledDeck } from '../decks'
import { decksForTag, legacyTagPath, parseDeckPath, playerBaseUrl, soloUrl, tagCounts, tagForSlug, tagPath } from '../deck-browse'
import DeckCard from '../components/DeckCard.vue'

const game = useGameStore()
const decks = ref<BundledDeck[]>([])
const loading = ref(true)
const loadError = ref('')
const tags = computed(() => tagCounts(decks.value))

onMounted(async () => {
  try {
    decks.value = await loadDecks()
    openRequestedDeck()
  } catch (e) {
    loadError.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
})

// Minimal history routing: tag pages are real URLs (<base>tag/<slug>), written as static pages by `hashquiz build`
// so search engines index them. Old #/tag/<tag> links are rewritten in place; back and forward keep working.
const base = import.meta.env.BASE_URL
function current() {
  const legacy = legacyTagPath(location.hash, base)
  if (legacy) history.replaceState(history.state, '', legacy)
  return parseDeckPath(location.pathname, base)
}
const route = ref(current())
const sync = () => { route.value = current() }
// popstate covers back/forward; hashchange catches an old #/tag/ link opened on an already loaded page.
onMounted(() => { window.addEventListener('popstate', sync); window.addEventListener('hashchange', sync) })
onBeforeUnmount(() => { window.removeEventListener('popstate', sync); window.removeEventListener('hashchange', sync) })

/** In-app navigation for plain clicks; modified clicks (new tab…) keep the browser behaviour. */
function go(e: MouseEvent, path: string) {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  history.pushState(null, '', path)
  sync()
  document.querySelector('.decks')?.scrollTo(0, 0)
}

const tag = computed(() => (route.value.kind === 'tag' ? tagForSlug(decks.value, route.value.slug) : undefined))
const tagLabel = computed(() => tag.value ?? (route.value.kind === 'tag' ? route.value.slug : ''))
const tagDecks = computed(() => (tag.value ? decksForTag(decks.value, tag.value) : []))

// The first page keeps the title written by `hashquiz build`; in-app navigation names the tag in the tab.
const firstTitle = document.title
const firstPath = location.pathname
watchEffect(() => {
  const title = route.value.kind === 'tag' ? `#${tagLabel.value} · HashQuiz` : 'HashQuiz Host'
  document.title = location.pathname === firstPath ? firstTitle : title
})

// The solo link needs a solo backend (the local dev server, or Supabase credentials); it opens the player app in this tab.
const soloEnabled = soloAvailable(config)
const playerBase = playerBaseUrl({ dev: import.meta.env.DEV, playerUrl: config.playerUrl }, location)
const soloHref = (deck: BundledDeck) =>
  soloEnabled && deck.quiz.meta.solo ? soloUrl(deck.slug, playerBase) : undefined

function pick(deck: BundledDeck) {
  game.startWithDeck(deck)
}

/** `?quiz=<slug>` (« Créer un salon » on a player quiz page) starts that deck's room at once; the query is dropped. */
function openRequestedDeck() {
  const params = new URLSearchParams(location.search)
  const slug = params.get('quiz')
  if (slug === null) return
  params.delete('quiz')
  const query = params.toString()
  history.replaceState(history.state, '', `${location.pathname}${query ? `?${query}` : ''}${location.hash}`)
  const deck = decks.value.find((d) => d.slug === slug)
  if (deck) pick(deck)
}
</script>

<style scoped>
/* The page scrolls on its own: the app shell is fixed height and the star backdrop stays put behind it. */
.decks { height: 100%; overflow-y: auto; }
.decks__inner {
  max-width: 84rem;
  margin: 0 auto;
  padding: 4vmin 4vmin 6vmin;
  display: flex;
  flex-direction: column;
  gap: 3vmin;
}
.decks__title { margin: 0; text-align: center; font-size: clamp(1.4rem, 3.4vmin, 2.4rem); }
.decks__hash { color: var(--hq-accent); margin-right: 0.1em; }
.decks__back {
  align-self: flex-start;
  color: var(--hq-text-muted);
  text-decoration: none;
  font-size: clamp(0.9rem, 1.8vmin, 1.2rem);
}
.decks__back:hover, .decks__back:focus-visible { color: var(--hq-text); text-decoration: underline; }
.decks__grid {
  list-style: none; margin: 0; padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 22rem), 1fr));
  gap: 2vmin;
}
.decks__empty { text-align: center; color: var(--hq-text-muted); }
.decks__heading { margin: 0 0 1.2vmin; color: var(--hq-text-muted); font-size: clamp(0.8rem, 1.6vmin, 1.1rem); }
.decks__taglist { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 1vmin; }
.decks__tag {
  display: inline-flex; align-items: center; gap: 0.5rem;
  padding: 0.35rem 0.8rem;
  background: color-mix(in srgb, var(--hq-surface) 82%, transparent);
  border: 1px solid var(--hq-border);
  border-radius: var(--hq-radius-sm);
  color: var(--hq-text);
  text-decoration: none;
  font-size: clamp(0.85rem, 1.8vmin, 1.2rem);
}
.decks__tag:hover { border-color: var(--hq-accent); }
.decks__tag:focus-visible { outline: 2px solid var(--hq-accent); outline-offset: 2px; }
.decks__tag-count { color: var(--hq-text-muted); font-size: 0.85em; }
</style>
