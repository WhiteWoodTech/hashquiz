<template>
  <div class="join">
    <ModeToggle v-if="soloEnabled" v-model="mode" :options="MODES" />
    <RoomJoin v-show="mode === 'room'" :host-href="hostHref" />
    <SoloCatalog v-if="soloEnabled" v-show="mode === 'solo'" :all="catalog" />
  </div>
</template>

<script setup lang="ts">
import { ref, defineAsyncComponent } from 'vue'
import { soloAvailable } from '@hashquiz/core'
import { config } from '../config'
import { hostUrl } from '../host-link'
import ModeToggle from '../components/ModeToggle.vue'
import RoomJoin from '../components/RoomJoin.vue'

/** The home (`/`: solo quiz cards and tags) and `/quiz` (every quiz, no tags), or the room join form. */
defineProps<{ catalog?: boolean }>()

// The solo list (and the deck bundle it needs) loads in its own chunk, only when solo can work.
const SoloCatalog = defineAsyncComponent(() => import('../components/SoloCatalog.vue'))
const soloEnabled = soloAvailable(config)
const hostHref = hostUrl(location)

const MODES: { key: 'solo' | 'room'; label: string }[] = [
  { key: 'solo', label: 'Jouer en solo' },
  { key: 'room', label: 'Rejoindre un salon' },
]

// Solo by default; a room join link (`?code=`) or no solo backend opens the room form.
const codeParam = new URLSearchParams(location.search).get('code')
const mode = ref<'solo' | 'room'>(soloEnabled && !codeParam ? 'solo' : 'room')
</script>

<style scoped>
.join { display: flex; flex-direction: column; align-items: center; padding-top: 0.5rem; }
</style>
