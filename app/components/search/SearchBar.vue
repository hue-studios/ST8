<script setup lang="ts">
import type { SearchPrompt, SearchResponse, SearchResult } from '#shared/utils/search'
import { SEARCH_MIN_LENGTH } from '#shared/utils/search'

/**
 * The search field and its live results, shared by the search panel (SearchDialog), the /search page and the home
 * page's How We Help section, so all three behave the same. Ported from Greater Opportunities' SearchBar.
 *
 * - Panel (default): results, the Ask ST8 answer and, before anything is typed, the core services' need lines as
 *   example prompts, in a scrolling area under the field.
 * - `inline`: the home page. Results drop under the field in a card while typing; no prompts, no answer.
 * - `:live="false"`: the /search page, which renders its own list on the server; the field only submits.
 *
 * Enter (or the button) goes to /search?q=. The component reads the prompts once, on mount, so in the panel they load
 * on the first open (the panel's content unmounts on close, which also clears the query).
 */
const props = withDefaults(defineProps<{
  id: string
  inline?: boolean
  live?: boolean
  autofocus?: boolean
  initial?: string
  limit?: number
}>(), { inline: false, live: true, autofocus: false, initial: '', limit: 8 })

const emit = defineEmits<{
  /** A result was chosen (clicked). */
  choose: [result: Pick<SearchResult, 'url' | 'external'>]
  /** The visitor submitted; the component navigates to /search itself. */
  submit: [query: string]
}>()

const query = ref(props.initial)
watch(() => props.initial, v => (query.value = v))
const results = ref<SearchResult[]>([])
const suggestions = ref<string[]>([])
const pending = ref(false)
const failed = ref(false)
const searched = ref('')

// Debounced so a sentence typed at speed is one request, not twenty.
const debounced = refDebounced(query, 220)

watch(debounced, async (value) => {
  if (!props.live) return
  const q = value.trim()
  if (q.length < SEARCH_MIN_LENGTH) {
    results.value = []
    suggestions.value = []
    searched.value = ''
    failed.value = false
    return
  }
  pending.value = true
  try {
    const data = await $fetch<SearchResponse>('/api/search', { query: { q, limit: props.limit } })
    // A slower earlier request must not overwrite a newer query's results.
    if (debounced.value.trim() !== q) return
    results.value = data.results
    suggestions.value = data.suggestions ?? []
    searched.value = q
    failed.value = false
  }
  catch {
    if (debounced.value.trim() !== q) return
    results.value = []
    suggestions.value = []
    searched.value = q
    failed.value = true
  }
  finally {
    if (debounced.value.trim() === q) pending.value = false
  }
})

const input = useTemplateRef<{ $el: HTMLInputElement } | HTMLInputElement>('input')
function focus() {
  const el = input.value
  ;((el && '$el' in el ? el.$el : el) as HTMLInputElement | null)?.focus()
}
defineExpose({ focus })

// The example prompts (panel only) come from the server, because the browser cannot call the CMS. If they fail the
// panel shows the hint without them.
const showPrompts = computed(() => props.live && !props.inline)
const prompts = ref<SearchPrompt[]>([])
onMounted(async () => {
  if (props.autofocus) {
    await nextTick()
    focus()
  }
  if (!showPrompts.value) return
  try {
    prompts.value = await $fetch<SearchPrompt[]>('/api/search/prompts')
  }
  catch {
    prompts.value = []
  }
})

/** Choosing a prompt fills the field; the debounced watch above runs the search. */
function choosePrompt(prompt: SearchPrompt) {
  query.value = prompt.need
  focus()
}

/** Choosing a completion fills the field with it, the same way. */
function chooseSuggestion(text: string) {
  query.value = text
  focus()
}

function submit() {
  const q = query.value.trim()
  if (q.length < SEARCH_MIN_LENGTH) return
  emit('submit', q)
  navigateTo({ path: '/search', query: { q } })
}

const showResults = computed(() => props.live && !!searched.value && searched.value === query.value.trim())

// Inline results close with Escape or a click outside the field and its card, and reopen on focus.
const root = useTemplateRef<HTMLElement>('root')
const dropOpen = ref(false)
onClickOutside(root, () => (dropOpen.value = false))
watch(query, () => (dropOpen.value = true))

// Keyboard (combobox). One list of options at a time: the results when there are some, else the example prompts
// (panel, before a search), else the core-service tiles (panel, nothing matched). Up and Down move the highlight,
// Enter opens it; with nothing highlighted Enter submits the search as before.
const hasResults = computed(() => showResults.value && !failed.value && results.value.length > 0)
// Completions sit above the results, and come first in the arrow-key order.
const shownSuggestions = computed(() => (showResults.value && !failed.value ? suggestions.value : []))
const sugCount = computed(() => shownSuggestions.value.length)

// A search that found nothing goes to the miss log once it has stood for a moment, so a half-typed word is not sent.
let missTimer: ReturnType<typeof setTimeout> | undefined
watch([showResults, results, failed], () => {
  clearTimeout(missTimer)
  if (!showResults.value || failed.value || results.value.length) return
  const q = searched.value
  missTimer = setTimeout(() => {
    if (searched.value === q && query.value.trim() === q && !results.value.length) reportSearchMiss(q)
  }, 1500)
})
onBeforeUnmount(() => clearTimeout(missTimer))
// Six prompts at a time: the staff-written ones first, then the core-service lines. Tiles are the core ones only.
const shownPrompts = computed(() => (showPrompts.value && !showResults.value && !pending.value ? prompts.value.slice(0, 6) : []))
const shownTiles = computed(() => (showPrompts.value && showResults.value && !failed.value && !results.value.length
  ? prompts.value.filter(p => p.kind !== 'saved')
  : []))
const optionCount = computed(() => {
  if (hasResults.value) return sugCount.value + results.value.length
  return sugCount.value + (shownPrompts.value.length || shownTiles.value.length)
})
const active = ref(-1)
watch([query, results], () => (active.value = -1))
// Completions are `-sug-0…`; results, prompts and tiles after them keep `-opt-0…`, counted from the first of their own.
const optionId = (i: number) => (i < sugCount.value ? `${props.id}-sug-${i}` : `${props.id}-opt-${i - sugCount.value}`)
/** The highlight's position within the results, prompts or tiles (−1 while it is on a completion). */
const listActive = computed(() => (active.value >= sugCount.value ? active.value - sugCount.value : -1))
const activeDescendant = computed(() => (active.value >= 0 && active.value < optionCount.value ? optionId(active.value) : undefined))
const listOpen = computed(() => optionCount.value > 0 && (!props.inline || dropOpen.value))

function openResult(r: Pick<SearchResult, 'url' | 'external'>) {
  emit('choose', r)
  if (r.external) navigateTo(r.url, { external: true, open: { target: '_blank', windowFeatures: { noopener: true } } })
  else navigateTo(r.url)
}

function onKeydown(e: KeyboardEvent) {
  if (!props.live || e.isComposing) return
  const n = optionCount.value
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (!n) return
    e.preventDefault()
    if (props.inline) dropOpen.value = true
    active.value = e.key === 'ArrowDown' ? (active.value + 1) % n : (active.value <= 0 ? n - 1 : active.value - 1)
    nextTick(() => document.getElementById(optionId(active.value))?.scrollIntoView({ block: 'nearest' }))
    return
  }
  if (e.key === 'Enter' && active.value >= 0 && active.value < n) {
    e.preventDefault()
    if (active.value < sugCount.value) return chooseSuggestion(shownSuggestions.value[active.value]!)
    const i = listActive.value
    if (hasResults.value) openResult(results.value[i]!)
    else if (shownPrompts.value.length) choosePrompt(shownPrompts.value[i]!)
    else openResult({ url: shownTiles.value[i]?.url ?? '/economic-development-services', external: false })
  }
}

</script>

<template>
  <div ref="root" :class="inline ? 'relative w-full' : 'flex min-h-0 flex-1 flex-col gap-3'" @keydown.esc="inline && (dropOpen = false)">
    <form role="search" class="flex items-center gap-2" :class="{ 'pr-8': !inline && live }" @submit.prevent="submit">
      <label :for="id" class="sr-only">Search the site</label>
      <div class="relative min-w-0 flex-1">
        <Icon name="lucide:search" class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-navy/50" />
        <St8Input
          :id="id"
          ref="input"
          v-model="query"
          type="search"
          name="q"
          autocomplete="off"
          maxlength="200"
          placeholder="Tell us what you need…"
          :role="live ? 'combobox' : undefined"
          :aria-controls="live ? `${id}-results` : undefined"
          :aria-expanded="live ? String(listOpen) : undefined"
          :aria-autocomplete="live ? 'list' : undefined"
          :aria-activedescendant="live ? activeDescendant : undefined"
          :class="['pl-9 text-base', inline || !live ? 'h-12' : 'h-11']"
          @focus="dropOpen = true"
          @keydown="onKeydown"
        />
      </div>
      <St8Button type="submit" class="shrink-0" :class="inline || !live ? 'h-12' : 'h-11'" aria-label="See all results">
        <span :class="live && !inline ? 'hidden sm:inline' : ''">Search</span>
        <Icon v-if="live && !inline" name="lucide:corner-down-left" class="size-4" />
      </St8Button>
    </form>

    <!-- Home page: the results drop under the field in a card. -->
    <div
      v-if="inline && live"
      v-show="dropOpen && showResults"
      :id="`${id}-results`"
      aria-live="polite"
      class="absolute inset-x-0 top-full z-30 mt-2 max-h-[60vh] overflow-y-auto rounded-lg bg-white p-2 text-left shadow-xl ring-1 ring-navy/10"
    >
      <template v-if="showResults">
        <SearchSuggestions
          v-if="shownSuggestions.length"
          :suggestions="shownSuggestions"
          :id-base="`${id}-sug`"
          :active-index="active < sugCount ? active : -1"
          @choose="chooseSuggestion"
        />
        <p v-if="failed" class="px-3 py-4 text-center text-sm text-navy/70">
          Search is not available right now. Please try again in a moment.
        </p>
        <template v-else-if="results.length">
          <SearchResultList :results="results" :id-base="`${id}-opt`" :active-index="listActive" @choose="emit('choose', $event)" />
          <NuxtLink
            :to="{ path: '/search', query: { q: searched } }"
            class="mt-1 flex items-center gap-2 rounded-md px-3 py-2.5 text-sm text-navy hover:bg-navy/5"
          >
            <Icon name="lucide:list" class="size-4 text-navy/50" />
            See all results for “{{ searched }}”
          </NuxtLink>
        </template>
        <div v-else class="px-3 py-4 text-center text-sm text-navy/70">
          <p>Nothing matched “{{ searched }}”. Try fewer words, or pick one of the five below.</p>
        </div>
      </template>
    </div>

    <!-- Search panel: answer, results and prompts in a scrolling area under the field. -->
    <div v-else-if="live" :id="`${id}-results`" class="min-h-0 flex-1 overflow-y-auto" aria-live="polite">
      <!-- Kept mounted while the visitor types: it waits for the query to settle before asking. -->
      <SearchAnswer :query="showResults && !failed && results.length ? searched : ''" @choose="emit('choose', $event)" />
      <template v-if="showResults">
        <SearchSuggestions
          v-if="shownSuggestions.length"
          :suggestions="shownSuggestions"
          :id-base="`${id}-sug`"
          :active-index="active < sugCount ? active : -1"
          @choose="chooseSuggestion"
        />
        <p v-if="failed" class="px-3 py-6 text-center text-sm text-navy/70">
          Search is not available right now. Please try again in a moment.
        </p>
        <template v-else-if="results.length">
          <SearchResultList :results="results" :id-base="`${id}-opt`" :active-index="listActive" @choose="emit('choose', $event)" />
          <NuxtLink
            :to="{ path: '/search', query: { q: searched } }"
            class="mt-1 flex items-center gap-2 rounded-md px-3 py-2.5 text-sm text-navy hover:bg-navy/5"
          >
            <Icon name="lucide:list" class="size-4 text-navy/50" />
            See all results for “{{ searched }}”
          </NuxtLink>
        </template>
        <div v-else class="px-3 py-6 text-center text-sm text-navy/70">
          <p>Nothing matched “{{ searched }}”.</p>
          <p class="mt-1">
            Try fewer words, or
            <NuxtLink to="/economic-development-services" class="underline">browse our services</NuxtLink>.
          </p>
          <SearchTiles
            v-if="shownTiles.length"
            :tiles="shownTiles"
            :id-base="`${id}-opt`"
            :active-index="listActive"
            class="text-left"
            @choose="emit('choose', $event)"
          />
        </div>
      </template>
      <div v-else-if="!pending" class="px-3 py-2">
        <p class="text-sm text-navy/70">
          Ask in your own words, or search for a program, a county or a person’s name.
        </p>
        <template v-if="shownPrompts.length">
          <p :id="`${id}-prompts-label`" class="mt-4 mb-1 text-xs tracking-widest text-navy/60 uppercase">
            Try one of these
          </p>
          <ul :aria-labelledby="`${id}-prompts-label`" role="listbox" class="-mx-3">
            <li v-for="(prompt, i) in shownPrompts" :key="`${prompt.kind}:${prompt.need}`" role="presentation">
              <button
                :id="optionId(sugCount + i)"
                type="button"
                role="option"
                :aria-selected="listActive === i"
                class="flex w-full items-start gap-3 rounded-md px-3 py-2.5 text-left text-sm text-navy hover:bg-navy/5 focus-visible:bg-navy/5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand"
                :class="listActive === i ? 'bg-navy/5 ring-2 ring-brand' : ''"
                @click="choosePrompt(prompt)"
              >
                <Icon name="lucide:message-circle" class="mt-0.5 size-4 shrink-0 text-navy/50" />
                <span class="min-w-0 flex-1">
                  “{{ prompt.need }}”
                  <span v-if="prompt.kind !== 'saved'" class="block text-xs text-navy/50">{{ prompt.title }}</span>
                </span>
              </button>
            </li>
          </ul>
        </template>
      </div>
    </div>
  </div>
</template>
