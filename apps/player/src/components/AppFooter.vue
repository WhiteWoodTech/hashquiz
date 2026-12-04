<template>
  <footer class="app-footer">
    <a class="app-footer__home" :href="MENU_PATH" aria-label="HashQuiz, accueil" @click="followLink">
      <BrandLogo inline />
    </a>
    <div class="app-footer__line">
      <p class="app-footer__made">
        Made with <span class="app-footer__heart" role="img" aria-label="amour">♥</span> and
        <a :href="SITE_URL" target="_blank" rel="noopener">HashQuiz</a>
      </p>
      <a class="app-footer__github" :href="REPO_URL" target="_blank" rel="noopener" aria-label="HashQuiz sur GitHub" title="HashQuiz sur GitHub">
        <AppIcon name="github" />
      </a>
    </div>
  </footer>
</template>

<script setup lang="ts">
import { BrandLogo } from '@hashquiz/ui'
import AppIcon from './AppIcon.vue'
import { REPO_URL, SITE_URL } from '../links'
import { followLink, MENU_PATH } from '../solo/route'
</script>

<style scoped>
.app-footer {
  display: flex; flex-direction: column; align-items: center; gap: 0.75rem;
  margin-top: 2.5rem; padding: 1.25rem 0 0.25rem;
  border-top: 1px solid var(--hq-border);
}
.app-footer__home { display: block; height: 1.5rem; border-radius: var(--hq-radius-sm); }
/* Discreet line: everything muted, the link and the GitHub icon light up on hover only. */
.app-footer__line { display: flex; align-items: center; gap: 0.6rem; font-size: 0.8rem; color: var(--hq-text-muted); }
.app-footer__made { margin: 0; }
.app-footer__heart { color: var(--hq-text-muted); }
.app-footer__line a { color: var(--hq-text-muted); text-decoration: none; }
.app-footer__line a:hover { color: var(--hq-text); }
.app-footer a:focus-visible { outline: 2px solid var(--hq-accent); outline-offset: 2px; }
.app-footer__github { display: inline-flex; padding: 0.2rem; font-size: 1rem; }
</style>
