<script setup lang="ts">
import type { SearchResult } from '#shared/utils/search'

/**
 * "Related" at the foot of a program or initiative page (plan Part 4, item 7): the three rows of the search index that
 * score highest for this page's own title, need and search phrases, so pages connect without staff curating it. Read
 * after the page, on the client, so it never holds the page up; nothing shows if there is nothing to show.
 */
const props = defineProps<{ url: string }>()
const { data } = useFetch<SearchResult[]>('/api/search/related', {
  query: { url: computed(() => props.url) },
  default: () => [],
  server: false,
  key: computed(() => `related:${props.url}`),
})
</script>

<template>
  <section v-if="data?.length" aria-labelledby="related-title" class="related mx-auto w-full max-w-3xl px-4 py-16 md:px-8">
    <h2 id="related-title" class="mb-4 text-center text-xs tracking-widest text-navy/60 uppercase">
      Related
    </h2>
    <SearchResultList :results="data" />
  </section>
</template>
