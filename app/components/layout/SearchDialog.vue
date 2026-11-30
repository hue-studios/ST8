<script setup lang="ts">
import type { SearchResult } from '#shared/utils/search'

/**
 * The site search panel. It opens from the header's search button, Cmd/Ctrl+K, and `/` when the visitor is not typing
 * in a field. The field, live results and example prompts are the shared SearchBar (also on the home page and /search);
 * this component is the dialog, the shortcuts, and closing on navigation. Its content unmounts on close, which clears
 * the query, and the prompts load on the first open.
 */
const { open } = useSearchOpen()

// A result navigates; the panel must not outlive the route change. (The dialog returns focus to the button itself.)
const route = useRoute()
watch(() => route.fullPath, () => (open.value = false))

// Closing the panel during a link's click cancels the router's navigation, so a site link is left to the route watch
// above. Only a link that does not change the route (an outside page in a new tab, or the page already shown) closes it.
const router = useRouter()
function chose(result: Pick<SearchResult, 'url' | 'external'>) {
  if (result.external || router.resolve(result.url).fullPath === route.fullPath) open.value = false
}

/** Cmd/Ctrl+K anywhere; "/" when the visitor is not already typing somewhere. */
useEventListener(import.meta.client ? window : null, 'keydown', (e: KeyboardEvent) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    open.value = !open.value
    return
  }
  if (e.key === '/' && !open.value && !e.metaKey && !e.ctrlKey && !e.altKey) {
    const el = e.target as HTMLElement | null
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return
    e.preventDefault()
    open.value = true
  }
})
</script>

<template>
  <St8Dialog
    v-model:open="open"
    title="Search"
    description="Search services, programs, news, events, resources and people."
    hide-title
    class="search-dialog top-[6vh] flex max-h-[88vh] translate-y-0 flex-col gap-3 p-4 sm:top-[10vh] sm:max-w-2xl sm:p-5"
  >
    <div class="flex min-h-0 flex-1 flex-col gap-3">
      <SearchBar id="site-search-input" autofocus @choose="chose" @submit="open = false" />

      <p class="hidden items-center justify-end gap-3 text-xs text-navy/50 sm:flex">
        <span><kbd class="rounded border px-1">Enter</kbd> all results</span>
        <span><kbd class="rounded border px-1">Esc</kbd> to close</span>
      </p>
    </div>
  </St8Dialog>
</template>
