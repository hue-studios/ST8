<script setup lang="ts">
import { NAV_EXTRA_LINKS, NAV_GROUPS, visibleLinks } from '#shared/utils/navigation'

// The phone menu: the full-screen navy panel on the ST8 sheet wrapper. The floating toolbar's Menu button opens it; a
// tap anywhere on the panel, its close button, Escape or a route change closes it. It sits at z 70, above the page
// header (60) so the header does not cover its logo and close button, and above the toolbar (40). Its links are the
// desktop menu's (the shared nav list), grouped under the same headings, with Search first and ARC Opportunities last.
const open = defineModel<boolean>('open', { default: false })

const hasPodcast = useHasPodcast()
const groups = computed(() => NAV_GROUPS.map(g => ({ ...g, links: visibleLinks(g.links, hasPodcast.value) })))

// Each row enters a step after the one above it (the stagger in layout/mobileNav.css stops at 15 rows), so number them.
const rows = computed(() => {
  let n = 1
  return groups.value.map(g => ({ ...g, step: n++, links: g.links.map(l => ({ ...l, step: n++ })) }))
})
const extraStep = computed(() => rows.value.reduce((max, g) => Math.max(max, ...g.links.map(l => l.step)), 0) + 1)
const delay = (step: number) => ({ transitionDelay: `${0.17 + step * 0.02}s` })

// The staggered entrance in layout/mobileNav.css runs on `.in-left`, so add it a frame after the panel mounts.
const shown = ref(false)
watch(open, (isOpen) => {
  shown.value = false
  if (isOpen) {
    nextTick(() => requestAnimationFrame(() => requestAnimationFrame(() => (shown.value = true))))
  }
})

const route = useRoute()
watch(() => route.fullPath, () => (open.value = false))

// Search hands over to the search panel once this sheet has closed, so the sheet's focus return does not steal focus
// from the panel's field.
const { open: searchOpen } = useSearchOpen()
function openSearch() {
  open.value = false
  setTimeout(() => (searchOpen.value = true), 50)
}
</script>

<template>
  <St8Sheet
    v-model:open="open"
    title="Menu"
    side="left"
    class="mobile-nav-sheet z-[70] inset-0 h-screen w-full max-w-none overflow-hidden border-0 bg-navy p-0 sm:max-w-none"
  >
    <nav id="nav-bar" aria-label="Main" :class="{ 'in-left': shown }" @click="open = false">
      <LayoutLogoName />
      <p :style="delay(0)">
        <button type="button" class="mobile-nav-search" @click.stop="openSearch">
          <Icon name="lucide:search" class="size-4" aria-hidden="true" />
          Search
        </button>
      </p>
      <template v-for="group in rows" :key="group.key">
        <p class="mobile-nav-title" :style="delay(group.step)">{{ group.label }}</p>
        <p v-for="link in group.links" :key="link.to" :style="delay(link.step)">
          <NuxtLink :to="link.to" class="mobile-nav-link">{{ link.label }}</NuxtLink>
        </p>
      </template>
      <p v-for="link in NAV_EXTRA_LINKS" :key="link.to" class="mobile-nav-extra" :style="delay(extraStep)">
        <NuxtLink :to="link.to" class="mobile-nav-link">{{ link.label }}</NuxtLink>
      </p>
      <div class="absolute tagline">
        <h4>Active</h4>
        <h4>Regional</h4>
        <h4>Now</h4>
      </div>
    </nav>
  </St8Sheet>
</template>

<style>
@import '~/assets/css/layout/mobileNav.css' layer(legacy);

@layer legacy {
  /* The old panel positioned and slid itself (translateX); the sheet does that now, so the nav fills the sheet. */
  .mobile-nav-sheet nav#nav-bar,
  .mobile-nav-sheet nav#nav-bar.in-left {
    position: relative;
    transform: none;
    /* The nav is the only thing that scrolls, so the sheet's close button (a child of the sheet) stays put. */
    height: 100%;
    min-height: 0;
    overscroll-behavior: contain;
    /* Grouped, the list can be taller than a short phone; `safe` keeps its top reachable instead of cut off. */
    justify-content: safe center;
    padding: 24px 0;
  }
  .mobile-nav-sheet nav#nav-bar {
    /* The logo SVG has no width of its own and filled the panel edge to edge; inset it like the links below it. */
    .logo-name svg {
      display: block;
      width: 80%;
      max-width: 320px;
      height: auto;
      margin: 0 auto;
    }
    .mobile-nav-search {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 8px 20px;
      border: 1px solid rgba(255, 255, 255, 0.3);
      border-radius: 999px;
      color: #fff;
      font-size: 13px;
      letter-spacing: 0.25em;
      text-transform: uppercase;
      margin-bottom: 8px;
    }
    p.mobile-nav-title:not(:first-of-type) {
      margin-top: 18px;
    }
    p.mobile-nav-extra {
      margin-top: 22px;
    }
  }
  /* The sheet's own close button, on navy. Above #nav-bar (z-index 100 in layout/mobileNav.css), with a 44px tap area. */
  .mobile-nav-sheet > button {
    color: #fff;
    z-index: 101;
    top: 6px;
    right: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    opacity: 0.85;
  }
}
</style>
