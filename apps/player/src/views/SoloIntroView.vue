<template>
  <div class="solo-intro">
    <p v-if="solo.phase === 'loading'" class="solo-intro__unavailable" role="status">Chargement du quiz…</p>
    <p v-else-if="solo.phase === 'unavailable' || !solo.deck" class="solo-intro__unavailable" role="status">
      Ce quiz n'est pas disponible en solo.
    </p>
    <template v-else>
      <form class="solo-intro__form" @submit.prevent="start">
        <label class="solo-label" for="solo-pseudo">Votre pseudo</label>
        <input
          id="solo-pseudo"
          v-model="pseudo"
          class="solo-input"
          autocomplete="nickname"
          required
          :maxlength="PSEUDO_MAX"
        />
        <button class="solo-btn hq-press" type="submit" :disabled="!pseudo.trim()">Commencer</button>
      </form>

      <SoloLeaderboard :live="solo.liveOthers" :rows="solo.board" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useSoloStore, PSEUDO_MAX } from '../stores/solo'
import { navigate, quizPath } from '../route'
import SoloLeaderboard from '../components/SoloLeaderboard.vue'
import '../solo/solo.css'

/** Solo mode of a quiz page: pseudo form and leaderboard; the run itself plays on `/quiz/<slug>/solo`. */
const props = defineProps<{ slug: string }>()

const solo = useSoloStore()
const pseudo = ref(solo.pseudo)

function start() {
  solo.start(pseudo.value)
  if (solo.phase === 'question') navigate(quizPath(props.slug, 'play'))
}
</script>

<style scoped>
.solo-intro { display: flex; flex-direction: column; gap: 1.25rem; }
.solo-intro__form { display: flex; flex-direction: column; gap: 0.6rem; }
.solo-intro__unavailable { text-align: center; color: var(--hq-text-muted); padding-top: 1rem; font-size: 1.1rem; }
</style>
