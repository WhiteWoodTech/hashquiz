<template>
  <button
    v-if="!open"
    type="button"
    class="code-card code-card--teaser"
    :aria-expanded="open"
    @click="reveal"
  >
    <span class="code-card__badge">Dès à présent</span>
    <span class="code-card__title">Coder et héberger mes propres quiz</span>
    <span class="code-card__skeleton" aria-hidden="true"><i /><i /><i /></span>
  </button>
  <section v-else class="code-card" aria-labelledby="code-card-title">
    <span class="code-card__badge">Dès à présent</span>
    <h3 id="code-card-title" class="code-card__title">Coder et héberger mes propres quiz</h3>
    <p class="code-card__text">
      Écrivez vos quiz en Markdown et jouez-les avec la librairie open source HashQuiz.
    </p>
    <a
      class="code-card__star hq-press"
      :href="REPO_URL"
      target="_blank"
      rel="noopener"
      aria-label="Mettre une étoile à HashQuiz sur GitHub"
    >
      <AppIcon name="github" />
      <span class="code-card__star-label"><AppIcon name="star" /> Star</span>
      <span v-if="stars !== null" class="code-card__star-count">{{ stars.toLocaleString('fr-FR') }}</span>
    </a>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from './AppIcon.vue'
import { REPO_API_URL, REPO_URL } from '../links'

// Collapsed like the "Créer mes quiz en ligne" card: the text and the star button show on click.
const open = ref(false)

// Star count from the public GitHub API, read on open; hidden when it does not answer (rate limit, offline).
const stars = ref<number | null>(null)
async function reveal() {
  open.value = true
  try {
    const res = await fetch(REPO_API_URL, { headers: { Accept: 'application/vnd.github+json' } })
    if (!res.ok) return
    const n = ((await res.json()) as { stargazers_count?: unknown }).stargazers_count
    if (typeof n === 'number') stars.value = n
  } catch {
    // Best effort only.
  }
}
</script>

<style scoped>
.code-card {
  width: 100%; display: flex; flex-direction: column; align-items: flex-start; gap: 0.5rem;
  padding: 1rem; background: var(--hq-surface);
  border: 1px solid var(--hq-border); border-radius: var(--hq-radius);
}
.code-card--teaser {
  font: inherit; color: var(--hq-text); text-align: left; cursor: pointer;
  border-style: dashed; transition: border-color 0.15s;
}
.code-card--teaser:hover { border-color: var(--hq-accent); }
.code-card--teaser:focus-visible { outline: 2px solid var(--hq-accent); outline-offset: 3px; }
.code-card__skeleton { display: flex; flex-direction: column; gap: 0.35rem; width: 100%; }
.code-card__skeleton i { display: block; height: 0.5rem; background: var(--hq-border); border-radius: 2px; }
.code-card__skeleton i:nth-child(2) { width: 80%; }
.code-card__skeleton i:nth-child(3) { width: 55%; }
.code-card__badge {
  font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em;
  padding: 0.1rem 0.4rem; background: var(--hq-accent); color: var(--hq-text); border-radius: 2px;
}
.code-card__title { margin: 0; font-size: 1.05rem; font-weight: 600; }
.code-card__text { margin: 0; font-size: 0.9rem; color: var(--hq-text-muted); }
.code-card__star {
  display: inline-flex; align-items: stretch; margin-top: 0.35rem;
  color: var(--hq-text); text-decoration: none; font-size: 0.95rem; font-weight: 600;
  border: 2px solid var(--hq-accent); border-radius: var(--hq-radius);
}
.code-card__star > .app-icon { align-self: center; margin: 0 0 0 0.6rem; }
.code-card__star-label { display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.45rem 0.7rem 0.45rem 0.5rem; }
.code-card__star-label .app-icon { width: 1em; height: 1em; color: var(--hq-warn); }
.code-card__star-count {
  display: inline-flex; align-items: center; padding: 0.45rem 0.7rem;
  border-left: 2px solid var(--hq-accent); font-variant-numeric: tabular-nums;
}
.code-card__star:hover { background: var(--hq-accent); }
.code-card__star:focus-visible { outline: 2px solid var(--hq-accent-2); outline-offset: 2px; }
</style>
