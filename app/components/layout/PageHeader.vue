<script setup lang="ts">
import { NAV_GROUPS, activeNavGroup, visibleLinks } from '#shared/utils/navigation'

// The bar stays put. Past the first 80px it is compact (shorter, smaller logo, the New York graphic folded away), and
// it stays compact while scrolling up; only getting back to the top restores it. `.scrolled` hands the home page's
// hero treatment over to the normal bar at the same point.
const SCROLLED_AT = 80

const { y } = useWindowScroll()
// The server renders the top-of-page bar; reading the scroll only once mounted keeps hydration matching it.
const mounted = useMounted()
const top = computed(() => (mounted.value ? Math.max(y.value, 0) : 0))

const isScrolled = computed(() => top.value > SCROLLED_AT)
const compact = isScrolled

// Pages that pin things under the bar (sticky titles, a table of contents) read its current height from
// `--st8-header`, which this class switches to the compact value.
useHead({ htmlAttrs: { class: computed(() => (compact.value ? 'header-compact' : '')) } })

// The desktop menu: the shared nav list, without the podcast link when there is none, and the current page's group.
const hasPodcast = useHasPodcast()
const navGroups = computed(() => NAV_GROUPS.map(g => ({ ...g, links: visibleLinks(g.links, hasPodcast.value) })))
const route = useRoute()
const activeGroup = computed(() => activeNavGroup(route.path))

const { open: searchOpen, toggle: toggleSearch } = useSearchOpen()
</script>

<template>
  <div id="page-header" :class="{ compact, scrolled: isScrolled }">
    <NuxtLink to="/">
      <LayoutLogo />
    </NuxtLink>
    <div id="page-nav">
      <St8NavMenu :groups="navGroups" :active="activeGroup" />
    </div>
    <!-- The sizes restate pageHeader.css as utilities, which now outrank it, over the button's own defaults. -->
    <St8Button
      variant="ghost"
      class="page-header__search hidden size-10 gap-[10px] rounded-[999px] p-0 hover:bg-transparent hover:text-brand lg:inline-flex lg:h-9 lg:w-auto lg:rounded-none lg:px-1"
      aria-label="Search"
      aria-haspopup="dialog"
      :aria-expanded="searchOpen"
      @click="toggleSearch"
    >
      <Icon name="lucide:search" class="page-header__search-icon" />
      <span class="page-header__search-label">Search</span>
    </St8Button>
    <LayoutNewYorkState />
  </div>
</template>

<style>
@import '~/assets/css/layout/pageHeader.css' layer(legacy);
</style>
