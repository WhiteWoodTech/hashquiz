<template>
  <section class="room" aria-labelledby="room-title">
    <h2 id="room-title" class="room__title">Rejoindre un salon</h2>
    <p class="room__sub">
      L'hôte lance le quiz sur grand écran et affiche un code ; les joueurs le saisissent ici, depuis leur téléphone,
      et répondent en direct.
    </p>

    <div class="room__form">
      <input
        v-model="code"
        class="hq-input"
        placeholder="Code de la partie (ex. ABC123)"
        aria-label="Code de la partie"
        style="text-transform:uppercase;letter-spacing:0.12em"
        maxlength="8"
      />
      <input v-model="pseudo" class="hq-input" placeholder="Votre pseudo" aria-label="Votre pseudo" maxlength="20" />
      <input v-model="email" class="hq-input" type="email" placeholder="Email (facultatif)" aria-label="Email (facultatif)" />

      <p v-if="game.connectError" class="room__error">{{ game.connectError }}</p>

      <button class="hq-btn-primary hq-press" :disabled="!code.trim() || !pseudo.trim()" @click="joinGame">
        Rejoindre la partie
      </button>
    </div>

    <div class="room__host">
      <p class="room__host-text">{{ hostText }}</p>
      <a class="room__host-btn hq-press" :href="hostHref">Créer un salon</a>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useGameStore } from '../stores/game'

withDefaults(defineProps<{
  /** Host app link (the deck list, or one deck's room from a quiz page). */
  hostHref: string
  hostText?: string
}>(), { hostText: "Vous animez ? Créez un salon depuis un ordinateur relié à l'écran." })

const game = useGameStore()
const code   = ref('')
const pseudo = ref('')
const email  = ref('')

onMounted(() => {
  // A room join link (`?code=`) fills the code; a persisted session for it rejoins at once
  // (sessionStorage survives reload and screen-lock).
  const codeParam = new URLSearchParams(location.search).get('code')
  if (codeParam) code.value = codeParam.toUpperCase()
  try {
    const raw = sessionStorage.getItem('hashquiz:player-session')
    if (raw && code.value) {
      const s = JSON.parse(raw) as { code: string; pseudo: string; email: string }
      if (s.code === code.value) {
        pseudo.value = s.pseudo
        email.value  = s.email
        game.connect(code.value, s.pseudo, s.email)
      }
    }
  } catch { /* ignore */ }
})

function joinGame() {
  game.connect(code.value.trim().toUpperCase(), pseudo.value.trim(), email.value.trim())
}
</script>

<style scoped>
.room  { width: 100%; display: flex; flex-direction: column; }
.room__title { margin: 0; font-size: 1.15rem; text-align: center; }
.room__sub   { color: var(--hq-text-muted); margin: 0.5rem 0 1.5rem; text-align: center; font-size: 0.95rem; }
.room__form  { width: 100%; display: flex; flex-direction: column; gap: 0.75rem; }
.room__error { color: var(--hq-wrong); font-size: 0.9rem; margin: 0; }
.room__host {
  display: flex; flex-direction: column; align-items: center; gap: 0.75rem;
  margin-top: 2rem; padding-top: 1.5rem; border-top: 1px dashed var(--hq-border); text-align: center;
}
.room__host-text { margin: 0; font-size: 0.9rem; color: var(--hq-text-muted); }
.room__host-btn {
  padding: 0.7rem 1.5rem; font-family: var(--hq-font-pixel); font-size: 1.05rem; font-weight: 700; text-decoration: none;
  color: var(--hq-accent); border: 2px solid var(--hq-accent); border-radius: var(--hq-radius);
}
.room__host-btn:hover { background: var(--hq-accent); color: var(--hq-text); }
.room__host-btn:focus-visible { outline: 2px solid var(--hq-accent-2); outline-offset: 2px; }
.hq-input {
  width: 100%; padding: 0.85rem; background: var(--hq-surface);
  border: 1px solid var(--hq-border); border-radius: var(--hq-radius);
  color: var(--hq-text); font-size: 1rem; font-family: inherit;
}
.hq-input:focus { outline: none; border-color: var(--hq-accent); }
.hq-btn-primary {
  padding: 0.9rem; background: var(--hq-accent); color: var(--hq-text);
  border: none; border-radius: var(--hq-radius); font-size: 1.1rem;
  cursor: pointer; font-family: var(--hq-font-pixel); font-weight: 700; margin-top: 0.25rem;
}
.hq-btn-primary:hover:not(:disabled) { background: color-mix(in srgb, var(--hq-accent) 80%, var(--hq-bg)); }
.hq-btn-primary:disabled { opacity: 0.4; cursor: not-allowed; }
</style>
