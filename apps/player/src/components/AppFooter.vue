<template>
  <footer class="app-footer">
    <p class="app-footer__made">
      Made with <span role="img" aria-label="amour">❤️</span> and
      <a :href="SITE_URL" target="_blank" rel="noopener">HashQuiz</a>
    </p>
    <a class="app-footer__github" :href="REPO_URL" target="_blank" rel="noopener" aria-label="HashQuiz sur GitHub" title="HashQuiz sur GitHub">
      <AppIcon name="github" />
    </a>
  </footer>
</template>

<script setup lang="ts">
import AppIcon from './AppIcon.vue'
import { REPO_URL, SITE_URL } from '../links'
</script>

<style scoped>
.app-footer {
  display: flex; align-items: center; justify-content: center; gap: 0.75rem;
  margin-top: 2.5rem; padding: 1rem 0 0.25rem;
  border-top: 1px solid var(--hq-border);
  font-size: 0.85rem; color: var(--hq-text-muted);
}
.app-footer__made { margin: 0; }
.app-footer a { color: var(--hq-text); }
.app-footer a:hover { color: var(--hq-accent); }
.app-footer a:focus-visible { outline: 2px solid var(--hq-accent); outline-offset: 2px; }
.app-footer__github { display: inline-flex; padding: 0.25rem; font-size: 1.1rem; }
</style>
