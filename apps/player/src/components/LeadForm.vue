<template>
  <section class="lead" aria-labelledby="lead-title">
    <p v-if="state === 'done'" class="lead__thanks" role="status">Merci, vous serez prévenu·e du lancement !</p>
    <form v-else class="lead__form" novalidate @submit.prevent="send">
      <h3 id="lead-title" class="lead__title">Créez vos propres quiz en SaaS : bientôt disponible.</h3>
      <p class="lead__note">
        La création est déjà disponible avec notre
        <a :href="REPO_URL" target="_blank" rel="noopener">librairie sur GitHub</a>.
      </p>
      <label class="solo-label" for="lead-email">Email</label>
      <input
        id="lead-email"
        v-model="email"
        class="solo-input"
        type="email"
        autocomplete="email"
        inputmode="email"
        required
        :aria-invalid="email !== '' && !emailOk"
      />
      <label class="solo-label" for="lead-segment">Vous êtes</label>
      <select id="lead-segment" v-model="segment" class="solo-input" required>
        <option value="" disabled>Choisir…</option>
        <option v-for="s in LEAD_SEGMENTS" :key="s" :value="s">{{ SEGMENT_LABELS[s] }}</option>
      </select>
      <label class="lead__consent">
        <input v-model="consent" type="checkbox" required />
        <span>J'accepte d'être recontacté·e au sujet de HashQuiz</span>
      </label>
      <button class="solo-btn solo-btn--ghost hq-press" type="submit" :disabled="!canSend">Me prévenir</button>
      <p v-if="state === 'error'" class="lead__error" role="status">Oups, réessayez.</p>
    </form>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { EMAIL_RE, LEAD_SEGMENTS, isLeadSegment, type LeadSegment, type LeadSource } from '@hashquiz/core'
import { useSoloStore } from '../stores/solo'
import { loadSoloDeps } from '../solo/load-deps'
import { REPO_URL } from '../links'
import '../solo/solo.css'

const props = withDefaults(defineProps<{ source?: LeadSource }>(), { source: 'solo-end' })

const SEGMENT_LABELS: Record<LeadSegment, string> = {
  'tech-trainer': 'Formateur·rice tech',
  'non-tech-trainer': 'Formateur·rice non tech',
  'training-org': 'Organisme de formation',
  company: 'Entreprise',
  teacher: 'Enseignant·e',
  speaker: 'Speaker (conférence, meetup)',
  'workshop-host': 'Animateur·rice d\'atelier',
  other: 'Autre',
}

const solo = useSoloStore()
const email = ref('')
const segment = ref<LeadSegment | ''>('')
const consent = ref(false)
const state = ref<'idle' | 'sending' | 'done' | 'error'>('idle')

const emailOk = computed(() => EMAIL_RE.test(email.value.trim()))
const canSend = computed(() => emailOk.value && isLeadSegment(segment.value) && consent.value && state.value !== 'sending')

async function send() {
  if (!canSend.value || !isLeadSegment(segment.value)) return
  state.value = 'sending'
  await loadSoloDeps()
  // Same outcome whether or not the email was already known.
  const r = await solo.submitLead(email.value, { segment: segment.value, source: props.source })
  state.value = r.ok ? 'done' : 'error'
}
</script>

<style scoped>
.lead {
  width: 100%; padding: 1rem; background: var(--hq-surface);
  border: 1px solid var(--hq-border); border-radius: var(--hq-radius);
}
.lead__form { display: flex; flex-direction: column; gap: 0.6rem; }
.lead__title { margin: 0; font-size: 1.05rem; }
.lead__note { margin: 0 0 0.25rem; font-size: 0.9rem; color: var(--hq-text-muted); }
.lead__note a { color: var(--hq-text); }
.lead__note a:hover { color: var(--hq-accent); }
.lead__consent { display: flex; gap: 0.6rem; align-items: flex-start; font-size: 0.9rem; color: var(--hq-text-muted); cursor: pointer; }
.lead__consent input { margin-top: 0.2rem; accent-color: var(--hq-accent); width: 1.1rem; height: 1.1rem; flex-shrink: 0; }
.lead__error { margin: 0; color: var(--hq-wrong); font-size: 0.9rem; }
.lead__thanks { margin: 0; text-align: center; color: var(--hq-correct); font-weight: 600; }
</style>
