<script setup lang="ts">
import type { SearchKind, SearchPrompt, SearchResponse } from '#shared/utils/search'
import { SEARCH_MIN_LENGTH } from '#shared/utils/search'

/**
 * /search?q=…, the full result list behind the search panel. Server-rendered so a search can be linked to and
 * bookmarked, and kept out of search engines (noindex here, disallowed in robots.txt, left out of the sitemap).
 */
const route = useRoute()
const query = computed(() => String(route.query.q ?? '').slice(0, 200))

const { data, pending, error } = await useFetch<SearchResponse>('/api/search', {
  query: { q: query, limit: 25 },
  default: () => ({ query: '', results: [] }),
})
const results = computed(() => data.value?.results ?? [])
const ready = computed(() => query.value.trim().length >= SEARCH_MIN_LENGTH)

// A query that found nothing goes to the miss log (once per query per page load).
onMounted(() => {
  watch([ready, pending, results], () => {
    if (ready.value && !pending.value && !error.value && !results.value.length) reportSearchMiss(query.value)
  }, { immediate: true })
})

// The core services, shown as tiles when nothing matched.
const { data: prompts } = await useFetch<SearchPrompt[]>('/api/search/prompts', { default: () => [] })
const tiles = computed(() => (prompts.value ?? []).filter(p => p.kind !== 'saved'))

// Type filters: chips over the results already returned, so a filter costs no request. Each chip shows its count and
// only appears when it has results, so a chip never leads to an empty list. Partners and podcasts sit under Resources.
const TYPE_GROUPS: { key: string; label: string; kinds: SearchKind[] }[] = [
  { key: 'services', label: 'Services', kinds: ['service', 'core_service'] },
  { key: 'programs', label: 'Programs', kinds: ['program', 'initiative'] },
  { key: 'news', label: 'News', kinds: ['news'] },
  { key: 'events', label: 'Events', kinds: ['event'] },
  { key: 'people', label: 'People', kinds: ['person'] },
  { key: 'resources', label: 'Resources', kinds: ['resource', 'podcast', 'partner'] },
]
const type = ref('all')
// A new search starts with everything, so a filter never hides the first results of a fresh query.
watch(query, () => (type.value = 'all'))
const chips = computed(() => [
  { key: 'all', label: 'All', count: results.value.length },
  ...TYPE_GROUPS.map(g => ({ key: g.key, label: g.label, count: results.value.filter(r => g.kinds.includes(r.kind)).length })),
].filter(c => c.key === 'all' || c.count > 0))
const visible = computed(() => {
  const group = TYPE_GROUPS.find(g => g.key === type.value)
  return group ? results.value.filter(r => group.kinds.includes(r.kind)) : results.value
})

// A getter: searching again from this page reuses the component, so a title read once would keep the first query.
useHead({ title: () => (query.value ? `Search: ${query.value} - Southern Tier 8` : 'Search - Southern Tier 8') })
useSeoMeta({
  description: 'Search Southern Tier 8 services, programs, news, events, resources and people.',
  robots: 'noindex, follow',
})
</script>

<template>
  <div id="search-page" class="mx-auto w-full max-w-3xl px-4 pt-24 pb-24 md:px-8">
    <h1 class="uppercase navy thin-font tracking-widest text-center mb-8">Search</h1>

    <!-- The shared field; this page renders its own list on the server, so it only submits. -->
    <SearchBar id="search-page-input" :live="false" :initial="query" />

    <div class="mt-8">
      <p v-if="!ready" class="text-navy/70">
        Type what you need in your own words, such as “we need help applying for a grant”, “broadband” or “CEDS”, or
        search for a person’s name.
      </p>
      <p v-else-if="pending" class="text-navy/70">
        Searching…
      </p>
      <p v-else-if="error" class="text-navy/70">
        Search is not available right now. Please try again in a moment.
      </p>
      <template v-else>
        <p class="mb-4 text-sm uppercase tracking-widest text-navy/60">
          {{ results.length }} result{{ results.length === 1 ? '' : 's' }} for “{{ query }}”
        </p>
        <template v-if="results.length">
          <SearchAnswer :query="query" />
          <div role="group" aria-label="Filter results by type" class="mb-4 flex flex-wrap gap-2">
            <button
              v-for="chip in chips"
              :key="chip.key"
              type="button"
              :aria-pressed="type === chip.key"
              class="rounded-full border px-3 py-1 text-sm text-navy transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-hidden"
              :class="type === chip.key ? 'border-navy bg-navy text-white' : 'border-navy/20 hover:bg-navy/5'"
              @click="type = chip.key"
            >
              {{ chip.label }} <span class="tabular-nums opacity-70">{{ chip.count }}</span>
            </button>
          </div>
          <SearchResultList :results="visible" />
        </template>
        <div v-else class="rounded-lg border p-8 text-center">
          <p>Nothing matched “{{ query }}”.</p>
          <p class="mt-2 text-sm text-navy/70">
            Try fewer words, or <NuxtLink to="/economic-development-services" class="underline">browse our services</NuxtLink>.
          </p>
          <SearchTiles v-if="tiles.length" :tiles="tiles" class="text-left" />
        </div>
      </template>
    </div>
  </div>
</template>
