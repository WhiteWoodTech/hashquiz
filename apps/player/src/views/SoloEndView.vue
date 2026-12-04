<template>
  <FxFireworks />
  <div class="solo-end">
    <div class="solo-end__summary">
      <p class="solo-end__name">{{ solo.pseudo }}</p>
      <p class="solo-end__score">{{ solo.score.toLocaleString('fr-FR') }} pts</p>
      <p class="solo-end__meta">
        {{ solo.correctCount }}/{{ solo.total }} bonnes réponses · {{ formatDuration(solo.totalTimeMs) }}
      </p>
      <p v-if="solo.myRank !== null" class="solo-end__rank">
        #{{ solo.myRank }}<template v-if="solo.runCount !== null"> sur {{ solo.runCount }}</template>
      </p>
    </div>

    <div class="solo-end__status" role="status">
      <template v-if="solo.submitState === 'saving'">Enregistrement du score…</template>
      <button v-else-if="solo.submitState === 'error'" class="solo-end__retry" @click="solo.retrySubmit()">
        Score non enregistré — réessayer
      </button>
      <template v-else-if="solo.submitState === 'stale'">
        Score non enregistré : ce quiz a été mis à jour. Rejouez pour utiliser la nouvelle version.
      </template>
    </div>

    <div class="solo-end__actions">
      <button class="solo-end__icon hq-press" aria-label="Rejouer" title="Rejouer" @click="solo.playAgain()">
        <AppIcon name="replay" />
      </button>
      <a class="solo-end__icon solo-end__icon--main hq-press" :href="MENU_PATH" aria-label="Accueil" title="Accueil" @click="followLink">
        <AppIcon name="home" />
      </a>
      <button class="solo-end__icon hq-press" aria-label="Partager" title="Partager" @click="share">
        <AppIcon name="share" />
      </button>
    </div>
    <p v-if="shareNote" class="solo-end__share-note" role="status">{{ shareNote }}</p>

    <SoloLeaderboard :live="solo.liveOthers" :rows="solo.board" />

    <CreateQuizCard source="solo-end" />
    <CodeQuizCard />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { FxFireworks } from '@hashquiz/ui'
import { useSoloStore } from '../stores/solo'
import { formatDuration } from '../solo/format'
import { followLink, MENU_PATH } from '../solo/route'
import { shareQuiz, shareText, shareUrl } from '../solo/share'
import SoloLeaderboard from '../components/SoloLeaderboard.vue'
import AppIcon from '../components/AppIcon.vue'
import CodeQuizCard from '../components/CodeQuizCard.vue'
import CreateQuizCard from '../components/CreateQuizCard.vue'
import '../solo/solo.css'

const solo = useSoloStore()

const SHARE_NOTES = { copied: 'Lien copié !', failed: 'Partage indisponible sur ce navigateur.' } as const
const shareNote = ref('')
async function share() {
  const d = solo.deck
  if (!d) return
  const title = d.quiz.meta.title || d.name
  const outcome = await shareQuiz({
    title,
    text: shareText({ title, score: solo.score, rank: solo.myRank }),
    url: shareUrl(d.slug, location),
  }, navigator)
  shareNote.value = outcome === 'copied' || outcome === 'failed' ? SHARE_NOTES[outcome] : ''
}
</script>

<style scoped>
.solo-end { display: flex; flex-direction: column; align-items: center; gap: 1.25rem; padding-top: 1rem; }
.solo-end__summary { text-align: center; }
.solo-end__name  { font-size: 1.3rem; font-weight: 700; margin: 0 0 0.25rem; }
.solo-end__score { font-family: var(--hq-font-pixel); color: var(--hq-figure); font-size: 2rem; font-weight: 700; margin: 0; }
.solo-end__meta  { color: var(--hq-text-muted); margin: 0.35rem 0 0; font-variant-numeric: tabular-nums; }
.solo-end__rank  { font-size: 1.15rem; font-weight: 700; margin: 0.5rem 0 0; }
.solo-end__actions { display: flex; justify-content: center; align-items: center; gap: 1rem; }
/* Small icon buttons; Accueil (home) is the main action, larger and filled. */
.solo-end__icon {
  display: inline-flex; align-items: center; justify-content: center;
  width: 3rem; height: 3rem; padding: 0; font-size: 1.15rem;
  color: var(--hq-accent); background: transparent; text-decoration: none; cursor: pointer;
  border: 2px solid var(--hq-accent); border-radius: var(--hq-radius);
}
.solo-end__icon:hover { background: var(--hq-accent); color: var(--hq-text); }
.solo-end__icon--main { width: 3.75rem; height: 3.75rem; font-size: 1.5rem; background: var(--hq-accent); color: var(--hq-text); }
.solo-end__icon--main:hover { background: color-mix(in srgb, var(--hq-accent) 80%, var(--hq-bg)); }
.solo-end__icon:focus-visible { outline: 2px solid var(--hq-accent-2); outline-offset: 2px; }
.solo-end__share-note { margin: -0.5rem 0 0; font-size: 0.85rem; color: var(--hq-text-muted); }
.solo-end__status { margin: 0; font-size: 0.9rem; color: var(--hq-text-muted); }
.solo-end__status:empty { display: none; }
.solo-end__retry {
  background: none; border: none; padding: 0.25rem; font-family: inherit;
  color: var(--hq-wrong); text-decoration: underline; cursor: pointer;
}
</style>
