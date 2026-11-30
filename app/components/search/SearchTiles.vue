<script setup lang="ts">
import type { SearchPrompt, SearchResult } from '#shared/utils/search'

/**
 * The core-service tiles, shown when a search matches nothing. Each tile goes to that core service's section, so a
 * visitor who cannot find their words still has the starting points. The search panel passes `idBase` and
 * `activeIndex` so the arrow keys can highlight a tile; /search leaves them out.
 */
withDefaults(defineProps<{ tiles: SearchPrompt[]; idBase?: string; activeIndex?: number }>(), {
  idBase: undefined,
  activeIndex: -1,
})
const emit = defineEmits<{ choose: [result: Pick<SearchResult, 'url' | 'external'>] }>()
</script>

<template>
  <div class="mt-4">
    <p class="mb-2 text-xs tracking-widest text-navy/60 uppercase">
      Or start with one of these
    </p>
    <ul :role="idBase ? 'listbox' : undefined" aria-label="Core services" class="grid gap-2 sm:grid-cols-2">
      <li v-for="(tile, i) in tiles" :key="tile.url ?? tile.title" :role="idBase ? 'presentation' : undefined">
        <NuxtLink
          :id="idBase ? `${idBase}-${i}` : undefined"
          :role="idBase ? 'option' : undefined"
          :aria-selected="idBase ? activeIndex === i : undefined"
          :to="tile.url ?? '/economic-development-services'"
          class="flex h-full flex-col rounded-md border border-navy/10 p-3 text-navy no-underline outline-hidden transition-colors hover:bg-navy/5 focus-visible:ring-2 focus-visible:ring-brand"
          :class="activeIndex === i ? 'bg-navy/5 ring-2 ring-brand' : ''"
          @click="emit('choose', { url: tile.url ?? '/economic-development-services', external: false })"
        >
          <span class="text-xs font-bold tracking-widest text-brand uppercase">{{ tile.title }}</span>
          <span class="mt-1 text-sm italic text-navy/80">“{{ tile.need }}”</span>
        </NuxtLink>
      </li>
    </ul>
  </div>
</template>
