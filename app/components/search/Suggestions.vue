<script setup lang="ts">
// Completions while typing (plan Part 4, item 5): up to three titles or search phrases that finish what the visitor has
// typed, as a row of chips above the results. Choosing one fills the field and searches. Options of the search field's
// combobox, so the arrow keys reach them first; `activeIndex` highlights the one they are on.
defineProps<{ suggestions: string[]; idBase: string; activeIndex: number }>()
const emit = defineEmits<{ choose: [text: string] }>()
</script>

<template>
  <div class="mb-2 flex flex-wrap items-center gap-2 px-3 pt-1">
    <span class="text-xs tracking-widest text-navy/60 uppercase">Try</span>
    <ul role="listbox" aria-label="Suggested searches" class="contents">
      <li v-for="(text, i) in suggestions" :key="text" role="presentation">
        <button
          :id="`${idBase}-${i}`"
          type="button"
          role="option"
          :aria-selected="activeIndex === i"
          class="flex items-center gap-1.5 rounded-full border border-navy/20 px-3 py-1 text-sm text-navy transition-colors hover:bg-navy/5 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-hidden"
          :class="activeIndex === i ? 'bg-navy/5 ring-2 ring-brand' : ''"
          @click="emit('choose', text)"
        >
          <Icon name="lucide:search" class="size-3.5 text-navy/50" />
          {{ text }}
        </button>
      </li>
    </ul>
  </div>
</template>
