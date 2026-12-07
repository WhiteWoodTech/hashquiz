<template>
  <FxBackdrop />
  <div class="app">
    <AppHeader />
    <main class="app__main">
      <template v-if="game.phase !== 'join'">
        <Transition name="status">
          <p v-if="game.status !== 'connected'" class="status-banner" :class="`status-banner--${game.status}`">
            {{ statusLabel }}
          </p>
        </Transition>
        <LobbyView    v-if="game.phase === 'lobby'"          />
        <QuestionView v-else-if="game.phase === 'question'"  />
        <PodiumView   v-else-if="game.phase === 'podium'"    />
      </template>
      <template v-else-if="route.kind === 'quiz' && route.mode === 'play'">
        <SoloQuestionView v-if="solo.phase === 'question' || solo.phase === 'revealed'" />
        <SoloEndView      v-else-if="solo.phase === 'end'" />
      </template>
      <QuizView v-else-if="route.kind === 'quiz'" :key="route.slug" :slug="route.slug" :mode="route.mode" />
      <TagsView v-else-if="route.kind === 'tags'" key="tags" />
      <TagsView v-else-if="route.kind === 'tag'" :key="`tag:${route.slug}`" :slug="route.slug" />
      <JoinView v-else :catalog="route.kind === 'home' && route.catalog" />
    </main>
    <AppFooter v-if="game.phase === 'join'" />
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { FxBackdrop } from '@hashquiz/ui'
import AppHeader from './components/AppHeader.vue'
import AppFooter from './components/AppFooter.vue'
import { useGameStore } from './stores/game'
import { useSoloStore } from './stores/solo'
import { loadSoloDeps } from './solo/load-deps'
import { deckSlug } from '@hashquiz/core/decks'
import { findDeck } from './solo/decks'
import { legacyRedirect, navigate, parseLegacySoloHash, parseRoute, quizPath, type Route } from './route'
import JoinView     from './views/JoinView.vue'
import LobbyView    from './views/LobbyView.vue'
import QuestionView from './views/QuestionView.vue'
import PodiumView   from './views/PodiumView.vue'

// Quiz, tag and solo screens (and the deck list, decks.json) load only on their routes.
const QuizView         = defineAsyncComponent(() => import('./views/QuizView.vue'))
const TagsView         = defineAsyncComponent(() => import('./views/TagsView.vue'))
const SoloQuestionView = defineAsyncComponent(() => import('./views/SoloQuestionView.vue'))
const SoloEndView      = defineAsyncComponent(() => import('./views/SoloEndView.vue'))

const game = useGameStore()
const solo = useSoloStore()
const route = shallowRef<Route>(parseRoute(location.pathname))
/** Slug of the deck the solo store has open (a quiz page), null elsewhere. */
const soloDeckId = ref<string | null>(null)

const playing = () => solo.phase === 'question' || solo.phase === 'revealed' || solo.phase === 'end'

/** Rewrites older links in place (no history entry): `#/solo/<deck id>`, `/solo/<slug>`, `/quiz/tag/<tag>/`. */
async function upgradeLegacyLink(): Promise<void> {
  const key = parseLegacySoloHash(location.hash)
  if (key !== null) {
    const deck = await findDeck(key).catch(() => undefined)
    history.replaceState(null, '', quizPath(deck?.slug ?? deckSlug(key)))
  }
  const moved = legacyRedirect(location.pathname)
  if (moved) history.replaceState(null, '', `${moved}${location.search}`)
}

/** Follows the path; `reopen` reloads the current quiz even when the path is unchanged. */
async function syncRoute(reopen = false) {
  await upgradeLegacyLink()
  const r = parseRoute(location.pathname)
  route.value = r
  const slug = r.kind === 'quiz' ? r.slug : null
  // Leaving the run page (back to the intro, another quiz, any page) abandons the run in progress.
  if (reopen || slug !== soloDeckId.value || (playing() && !(r.kind === 'quiz' && r.mode === 'play'))) {
    if (soloDeckId.value !== null) solo.abandon()
    soloDeckId.value = slug
    if (slug !== null) {
      await loadSoloDeps()
      if (soloDeckId.value !== slug) return
      // The store opens a deck by manifest id or slug (findDeck), and keys runs and leaderboards by its id.
      await solo.open(slug)
      if (soloDeckId.value !== slug) return
    }
  }
  // The run page without a run (reload, shared link): back to the quiz page.
  if (r.kind === 'quiz' && r.mode === 'play' && !playing()) navigate(quizPath(r.slug), { replace: true })
}

// Joining a room from a quiz page leaves that quiz's solo channels.
watch(() => game.phase, (phase) => {
  if (phase !== 'join' && soloDeckId.value !== null) {
    solo.abandon()
    soloDeckId.value = null
  }
})

// Leaving the page mid-run abandons it; coming back from the back/forward cache reopens the quiz page.
function onPageHide() {
  if (soloDeckId.value === null) return
  solo.abandon()
}
function onPageShow(e: PageTransitionEvent) {
  if (e.persisted) void syncRoute(true)
}
const onRouteChange = () => { void syncRoute() }

// Pages keep the title written by `hashquiz build` on load; in-app navigation names the quiz and tag pages in their
// views, and gives the home its title back.
const homeTitle = route.value.kind === 'home' ? document.title : 'HashQuiz'
watch(route, (r) => { if (r.kind === 'home') document.title = homeTitle })

onMounted(() => {
  void syncRoute()
  window.addEventListener('popstate', onRouteChange)
  window.addEventListener('hashchange', onRouteChange)
  window.addEventListener('pagehide', onPageHide)
  window.addEventListener('pageshow', onPageShow)
})
onUnmounted(() => {
  window.removeEventListener('popstate', onRouteChange)
  window.removeEventListener('hashchange', onRouteChange)
  window.removeEventListener('pagehide', onPageHide)
  window.removeEventListener('pageshow', onPageShow)
})

const statusLabel = computed(() => {
  switch (game.status) {
    case 'connecting':   return 'Connexion…'
    case 'reconnecting': return 'Reconnexion…'
    case 'offline':      return 'Hors ligne'
    default:             return ''
  }
})
</script>

<style>
.app {
  position: relative; z-index: 1; min-height: 100vh; min-height: 100dvh; max-width: 480px; margin: 0 auto;
  padding: 1.25rem;
  display: flex; flex-direction: column;
}
.app__main { flex: 1 0 auto; }

.status-banner {
  position: sticky; top: 0; z-index: 10;
  margin: 0 -1.25rem 0.75rem;
  padding: 0.4rem 1rem;
  text-align: center;
  font-size: 0.85rem;
  font-weight: 500;
  border-bottom: 1px solid var(--hq-border);
}
.status-banner--connecting,
.status-banner--reconnecting {
  background: color-mix(in srgb, var(--hq-warn) 18%, transparent);
  color: var(--hq-warn);
}
.status-banner--offline {
  background: color-mix(in srgb, var(--hq-wrong) 18%, transparent);
  color: var(--hq-wrong);
}
.status-enter-active, .status-leave-active { transition: opacity 0.2s, transform 0.2s; }
.status-enter-from, .status-leave-to { opacity: 0; transform: translateY(-100%); }
</style>
