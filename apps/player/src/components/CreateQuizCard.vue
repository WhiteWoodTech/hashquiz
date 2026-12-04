<template>
  <LeadForm v-if="open" :source="source" />
  <button
    v-else
    type="button"
    class="create-card"
    :aria-expanded="open"
    @click="open = true"
  >
    <span class="create-card__badge">Bientôt</span>
    <span class="create-card__title">Créer mes quiz en ligne</span>
    <span class="create-card__skeleton" aria-hidden="true"><i /><i /><i /></span>
  </button>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import type { LeadSource } from '@hashquiz/core'
import LeadForm from './LeadForm.vue'

/** "Create my quiz" teaser: opens the lead form on click (cloud creation is not available yet). */
defineProps<{ source: LeadSource }>()
const open = ref(false)
</script>

<style scoped>
.create-card {
  width: 100%; display: flex; flex-direction: column; align-items: flex-start; gap: 0.5rem;
  padding: 1rem; font: inherit; color: var(--hq-text); text-align: left; cursor: pointer;
  background: var(--hq-surface); border: 1px dashed var(--hq-border); border-radius: var(--hq-radius);
  transition: border-color 0.15s;
}
.create-card:hover { border-color: var(--hq-accent); }
.create-card:focus-visible { outline: 2px solid var(--hq-accent); outline-offset: 3px; }
.create-card__badge {
  font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em;
  padding: 0.1rem 0.4rem; background: var(--hq-accent); color: var(--hq-text); border-radius: 2px;
}
.create-card__title { font-size: 1.05rem; font-weight: 600; }
.create-card__skeleton { display: flex; flex-direction: column; gap: 0.35rem; width: 100%; }
.create-card__skeleton i { display: block; height: 0.5rem; background: var(--hq-border); border-radius: 2px; }
.create-card__skeleton i:nth-child(2) { width: 80%; }
.create-card__skeleton i:nth-child(3) { width: 55%; }
</style>
