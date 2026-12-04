<template>
  <header class="app-header">
    <div class="app-header__inner">
      <a class="app-header__home" :href="MENU_PATH" aria-label="HashQuiz, accueil" @click="followLink">
        <BrandLogo inline />
      </a>
    </div>
  </header>
</template>

<script setup lang="ts">
import { BrandLogo } from '@hashquiz/ui'
import { followLink, MENU_PATH } from '../solo/route'
</script>

<style scoped>
/* Fixed bar: the page scrolls under it instead of running into the logo. */
.app-header {
  position: fixed; top: 0; left: 0; right: 0; z-index: 50;
  height: var(--app-header-h);
  background: color-mix(in srgb, var(--hq-bg) 88%, transparent);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  border-bottom: 1px solid var(--hq-border);
}
.app-header__inner { max-width: 480px; height: 100%; margin: 0 auto; padding: 0 1.25rem; display: flex; align-items: center; }
.app-header__home { display: block; height: 1.75rem; border-radius: var(--hq-radius-sm); }
.app-header__home:focus-visible { outline: 2px solid var(--hq-accent); outline-offset: 4px; }
</style>
