<script setup lang="ts">
import { NAV_GROUPS, activeNavGroup, visibleLinks } from '#shared/utils/navigation'

// The bar stays put. Scrolling down compacts it (shorter, smaller logo, the New York graphic folded away) and scrolling
// up, or getting back near the top, restores it. `.scrolled` (after 80px) still hands the home page's hero treatment
// over to the normal bar.
const SCROLLED_AT = 80
// How far the page must travel in one direction before the bar changes, so a jittery trackpad doesn't flicker it.
const TRAVEL = 12

const { y } = useWindowScroll()
// The server renders the top-of-page bar; reading the scroll only once mounted keeps hydration matching it.
const mounted = useMounted()
const top = computed(() => (mounted.value ? Math.max(y.value, 0) : 0))

const isScrolled = computed(() => top.value > SCROLLED_AT)
const compact = ref(false)
// The furthest point reached in the current direction: the lowest while full, the highest while compact.
let turn = 0

watch(top, (current) => {
  if (current <= SCROLLED_AT) {
    compact.value = false
    turn = current
    return
  }
  const travelled = current - turn
  if (compact.value ? travelled <= -TRAVEL : travelled >= TRAVEL) {
    compact.value = !compact.value
    turn = current
  }
  else if (compact.value ? current > turn : current < turn) {
    turn = current
  }
})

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
    <div id="page-nav" class="flex flex-row">
      <St8NavMenu :groups="navGroups" :active="activeGroup" />
    </div>
    <St8Button
      variant="ghost"
      class="page-header__search"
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

<style lang="scss">
@use '~/assets/scss/layout/pageHeader';
</style>
