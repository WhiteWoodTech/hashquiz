<template>
  <FxBackdrop />
  <AppHeader />
  <div class="app">
    <main class="app__main">
      <template v-if="soloDeckId !== null">
        <SoloQuestionView v-if="solo.phase === 'question' || solo.phase === 'revealed'" />
        <SoloEndView      v-else-if="solo.phase === 'end'" />
        <SoloIntroView    v-else-if="soloReady" :key="soloDeckId" />
      </template>
      <template v-else>
        <Transition name="status">
          <p
            v-if="game.phase !== 'join' && game.status !== 'connected'"
            class="status-banner"
            :class="`status-banner--${game.status}`"
          >
            {{ statusLabel }}
          </p>
        </Transition>
        <JoinView     v-if="game.phase === 'join'"      />
        <LobbyView    v-else-if="game.phase === 'lobby'"     />
        <QuestionView v-else-if="game.phase === 'question'"  />
        <PodiumView   v-else-if="game.phase === 'podium'"    />
      </template>
    </main>
    <AppFooter v-if="soloDeckId !== null || game.phase === 'join'" />
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref } from 'vue'
import { FxBackdrop } from '@hashquiz/ui'
import AppHeader from './components/AppHeader.vue'
import AppFooter from './components/AppFooter.vue'
import { useGameStore } from './stores/game'
import { useSoloStore } from './stores/solo'
import { loadSoloDeps } from './solo/load-deps'
import { deckSlug } from '@hashquiz/core/decks'
import { findDeck } from './solo/decks'
import { parseLegacySoloHash, parseSoloPath, soloPath } from './solo/route'
import JoinView     from './views/JoinView.vue'
import LobbyView    from './views/LobbyView.vue'
import QuestionView from './views/QuestionView.vue'
import PodiumView   from './views/PodiumView.vue'

// Solo screens (and the deck list, decks.json) load only on a `/solo/<slug>` route.
const SoloIntroView    = defineAsyncComponent(() => import('./views/SoloIntroView.vue'))
const SoloQuestionView = defineAsyncComponent(() => import('./views/SoloQuestionView.vue'))
const SoloEndView      = defineAsyncComponent(() => import('./views/SoloEndView.vue'))

const game = useGameStore()
const solo = useSoloStore()
const soloDeckId = ref<string | null>(null)
const soloReady = ref(false)

/** Rewrites an old `#/solo/<deck id>` link to its `/solo/<slug>` path, in place (no history entry). */
async function upgradeLegacyLink(): Promise<void> {
  const key = parseLegacySoloHash(location.hash)
  if (key === null) return
  const deck = await findDeck(key).catch(() => undefined)
  history.replaceState(null, '', soloPath(deck?.slug ?? deckSlug(key)))
}

/** Follows the path; `reopen` restarts the current solo deck even when the path is unchanged. */
async function syncRoute(reopen = false) {
  await upgradeLegacyLink()
  // The store opens a deck by manifest id or slug (findDeck), and keys runs and leaderboards by its id.
  const deckId = parseSoloPath(location.pathname)?.slug ?? null
  if (deckId === soloDeckId.value && !reopen) return
  if (soloDeckId.value !== null) solo.abandon()
  soloDeckId.value = deckId
  soloReady.value = false
  if (deckId === null) return
  await loadSoloDeps()
  if (soloDeckId.value !== deckId) return
  // open() sets the phase (`loading`) synchronously; the deck, then the leaderboard, fill in when they arrive.
  const opening = solo.open(deckId)
  soloReady.value = true
  await opening
}

// Leaving the page mid-run abandons it but keeps the solo route (blank until reopened, never the room
// JoinView); coming back from the back/forward cache reopens the deck on its intro screen.
function onPageHide() {
  if (soloDeckId.value === null) return
  solo.abandon()
  soloReady.value = false
}
function onPageShow(e: PageTransitionEvent) {
  if (e.persisted) void syncRoute(true)
}
const onRouteChange = () => { void syncRoute() }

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
:root { --app-header-h: 3.25rem; }
.app {
  position: relative; z-index: 1; min-height: 100vh; min-height: 100dvh; max-width: 480px; margin: 0 auto;
  padding: calc(var(--app-header-h) + 1rem) 1.25rem 1.25rem;
  display: flex; flex-direction: column;
}
.app__main { flex: 1 0 auto; }

.status-banner {
  position: sticky; top: var(--app-header-h); z-index: 10;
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
