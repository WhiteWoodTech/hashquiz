<template>
  <div class="quiz">
    <p v-if="state === 'loading'" class="quiz__note" role="status">Chargement du quiz…</p>
    <template v-else-if="state === 'missing' || !deck">
      <p class="quiz__note" role="status">Ce quiz n'existe pas, ou plus.</p>
      <a class="quiz__back" :href="CATALOG_PATH" @click="followLink">Voir tous les quiz</a>
    </template>
    <template v-else>
      <ModeToggle v-if="soloMode" :model-value="shown" :options="modes" />

      <QuizInfoPanel
        :quiz-info="info!"
        :play-count="soloMode ? (solo.runCount ?? undefined) : undefined"
        :records="soloMode ? soloRecords(solo.top) : undefined"
        :tag-href="tagPath"
        compact
        full-description
        @tag-click="followLink"
      />

      <SoloIntroView v-if="shown === 'solo'" :slug="slug" />
      <RoomJoin
        v-else
        :host-href="createHref"
        host-text="Vous animez ? Créez un salon sur ce quiz depuis un ordinateur relié à l'écran."
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, shallowRef, ref } from 'vue'
import { QuizInfoPanel } from '@hashquiz/ui'
import { soloAvailable } from '@hashquiz/core'
import { deckInfo, type LoadedDeck } from '@hashquiz/core/decks'
import { config } from '../config'
import { hostUrl } from '../host-link'
import { CATALOG_PATH, followLink, quizPath, tagPath, type QuizMode } from '../route'
import { findDeck } from '../solo/decks'
import { soloRecords } from '../solo/records'
import { useSoloStore } from '../stores/solo'
import ModeToggle from '../components/ModeToggle.vue'
import RoomJoin from '../components/RoomJoin.vue'
import SoloIntroView from './SoloIntroView.vue'

/**
 * A quiz page (`/quiz/<slug>`, `/quiz/<slug>/host`): the deck card, then its modes. Solo (default, when the deck
 * is solo and a solo backend is set) shows the pseudo form and leaderboard; room shows the join form and a link to
 * create a room on this quiz. Never a question: the deck's questions stay private.
 */
const props = defineProps<{ slug: string; mode: QuizMode }>()

const solo = useSoloStore()
const deck = shallowRef<LoadedDeck | null>(null)
const state = ref<'loading' | 'ready' | 'missing'>('loading')
const info = computed(() => (deck.value ? deckInfo(deck.value) : null))

onMounted(async () => {
  try {
    deck.value = (await findDeck(props.slug)) ?? null
  } catch (e) {
    console.error('Quiz list unavailable:', e)
  }
  state.value = deck.value ? 'ready' : 'missing'
  if (deck.value) document.title = `${deck.value.name} · HashQuiz`
})

/** Solo is offered when the deck allows it and the site has a solo backend. */
const soloMode = computed(() => soloAvailable(config) && !!deck.value?.quiz.meta.solo)
const shown = computed<'solo' | 'room'>(() => (soloMode.value && props.mode === 'intro' ? 'solo' : 'room'))
const modes = computed(() => [
  { key: 'solo' as const, label: 'Jouer en solo', href: quizPath(props.slug) },
  { key: 'room' as const, label: 'Rejoindre un salon', href: quizPath(props.slug, 'room') },
])
const createHref = computed(() => `${hostUrl(location)}?quiz=${encodeURIComponent(props.slug)}`)
</script>

<style scoped>
.quiz { display: flex; flex-direction: column; gap: 1.25rem; padding-top: 0.5rem; }
.quiz :deep(.modes) { margin-bottom: 0; }
.quiz__note { text-align: center; color: var(--hq-text-muted); padding-top: 3rem; font-size: 1.1rem; margin: 0; }
.quiz__back { align-self: center; color: var(--hq-accent); }
</style>
