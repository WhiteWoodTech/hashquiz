<template>
  <div class="join">
    <div v-if="soloEnabled" class="join__modes" role="group" aria-label="Mode de jeu">
      <button
        type="button"
        class="join__mode"
        :class="{ 'join__mode--on': mode === 'solo' }"
        :aria-pressed="mode === 'solo'"
        @click="mode = 'solo'"
      >Jouer en solo</button>
      <button
        type="button"
        class="join__mode"
        :class="{ 'join__mode--on': mode === 'room' }"
        :aria-pressed="mode === 'room'"
        @click="mode = 'room'"
      >Rejoindre un salon</button>
    </div>

    <section v-show="mode === 'room'" class="join__room" aria-labelledby="join-room-title">
      <h2 id="join-room-title" class="join__title">Rejoindre un salon</h2>
      <p class="join__sub">
        L'hôte lance le quiz sur grand écran et affiche un code ; les joueurs le saisissent ici, depuis leur téléphone,
        et répondent en direct.
      </p>

      <div class="join__form">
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

        <p v-if="game.connectError" class="join__error">{{ game.connectError }}</p>

        <button class="hq-btn-primary hq-press" :disabled="!code.trim() || !pseudo.trim()" @click="joinGame">
          Rejoindre la partie
        </button>
      </div>

      <div class="join__host">
        <p class="join__host-text">Vous animez ? Créez un salon depuis un ordinateur relié à l'écran.</p>
        <a class="join__host-btn hq-press" :href="hostHref">Créer un salon</a>
      </div>
    </section>

    <SoloCatalog v-if="soloEnabled" v-show="mode === 'solo'" />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, defineAsyncComponent } from 'vue'
import { useGameStore } from '../stores/game'
import { soloAvailable } from '@hashquiz/core'
import { config } from '../config'
import { hostUrl } from '../host-link'

// The solo list (and the deck bundle it needs) loads in its own chunk, only when solo can work.
const SoloCatalog = defineAsyncComponent(() => import('../components/SoloCatalog.vue'))
const soloEnabled = soloAvailable(config)

const game = useGameStore()
const code   = ref('')
const pseudo = ref('')
const email  = ref('')
const hostHref = hostUrl(location)

// Solo by default; a room join link (`?code=`) or no solo backend opens the room form.
const codeParam = new URLSearchParams(location.search).get('code')
const mode = ref<'solo' | 'room'>(soloEnabled && !codeParam ? 'solo' : 'room')

onMounted(() => {
  if (codeParam) code.value = codeParam.toUpperCase()
  // Auto-rejoin if a persisted session exists for this code (sessionStorage survives reload and screen-lock)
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
.join { display: flex; flex-direction: column; align-items: center; padding-top: 0.5rem; }
.join__modes {
  display: flex; width: 100%; margin-bottom: 1.75rem; padding: 0.25rem;
  background: var(--hq-surface); border: 1px solid var(--hq-border); border-radius: var(--hq-radius);
}
.join__mode {
  flex: 1 1 0; padding: 0.6rem 0.5rem; font: inherit; font-size: 0.95rem; font-weight: 600; cursor: pointer;
  color: var(--hq-text-muted); background: transparent; border: none; border-radius: var(--hq-radius-sm);
}
.join__mode:hover { color: var(--hq-text); }
.join__mode--on { background: var(--hq-accent); color: var(--hq-text); }
.join__mode:focus-visible { outline: 2px solid var(--hq-accent-2); outline-offset: 2px; }
.join__room  { width: 100%; display: flex; flex-direction: column; }
.join__title { margin: 0; font-size: 1.15rem; text-align: center; }
.join__sub   { color: var(--hq-text-muted); margin: 0.5rem 0 1.5rem; text-align: center; font-size: 0.95rem; }
.join__form  { width: 100%; display: flex; flex-direction: column; gap: 0.75rem; }
.join__error { color: var(--hq-wrong); font-size: 0.9rem; margin: 0; }
.join__host {
  display: flex; flex-direction: column; align-items: center; gap: 0.75rem;
  margin-top: 2rem; padding-top: 1.5rem; border-top: 1px dashed var(--hq-border); text-align: center;
}
.join__host-text { margin: 0; font-size: 0.9rem; color: var(--hq-text-muted); }
.join__host-btn {
  padding: 0.7rem 1.5rem; font-family: var(--hq-font-pixel); font-size: 1.05rem; font-weight: 700; text-decoration: none;
  color: var(--hq-accent); border: 2px solid var(--hq-accent); border-radius: var(--hq-radius);
}
.join__host-btn:hover { background: var(--hq-accent); color: var(--hq-text); }
.join__host-btn:focus-visible { outline: 2px solid var(--hq-accent-2); outline-offset: 2px; }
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
