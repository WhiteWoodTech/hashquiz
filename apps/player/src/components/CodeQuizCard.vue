<template>
  <section class="code-card" aria-labelledby="code-card-title">
    <span class="code-card__badge">Dès à présent</span>
    <h3 id="code-card-title" class="code-card__title">Codez vos propres quiz</h3>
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
import { onMounted, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import { REPO_API_URL, REPO_URL } from '../links'

// Star count from the public GitHub API; hidden when it does not answer (rate limit, offline).
const stars = ref<number | null>(null)
onMounted(async () => {
  try {
    const res = await fetch(REPO_API_URL, { headers: { Accept: 'application/vnd.github+json' } })
    if (!res.ok) return
    const n = ((await res.json()) as { stargazers_count?: unknown }).stargazers_count
    if (typeof n === 'number') stars.value = n
  } catch {
    // Best effort only.
  }
})
</script>

<style scoped>
.code-card {
  width: 100%; display: flex; flex-direction: column; align-items: flex-start; gap: 0.5rem;
  padding: 1rem; background: var(--hq-surface);
  border: 1px solid var(--hq-border); border-radius: var(--hq-radius);
}
.code-card__badge {
  font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em;
  padding: 0.1rem 0.4rem; background: var(--hq-correct); color: var(--hq-bg); border-radius: 2px; font-weight: 600;
}
.code-card__title { margin: 0; font-size: 1.05rem; }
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
