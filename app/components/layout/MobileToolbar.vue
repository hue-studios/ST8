<script setup lang="ts">
// The phone and tablet toolbar (under 1024px): a floating frosted-glass pill at the bottom of the screen with six icon
// buttons. Home, Initiatives, Programs and News are links, in the main navigation's order (pages slide forward and back
// by that order: plugins/page-slide.client.ts); Search opens the search panel (it moved here from the phone header);
// Menu opens the phone menu. A glass "puck" sits behind the current section's button and slides to the new one when
// the route changes; on a page outside those four it fades out where it was.
const menuOpen = defineModel<boolean>('menuOpen', { default: false })
const { open: searchOpen } = useSearchOpen()
const route = useRoute()

interface Item {
  key: string
  label: string
  icon: string
  to?: string
  /** Paths under `to` also count as this section (not for Home, which matches only itself). */
  prefix?: boolean
  /** Paths under `to` that belong to another menu group instead. */
  except?: string[]
}
const ITEMS: Item[] = [
  { key: 'home', label: 'Home', icon: 'lucide:house', to: '/' },
  { key: 'initiatives', label: 'Initiatives', icon: 'lucide:flag', to: '/economic-development-initiatives', prefix: true },
  { key: 'programs', label: 'Programs', icon: 'lucide:layers', to: '/economic-development-programs', prefix: true, except: ['/economic-development-programs/housing'] },
  { key: 'news', label: 'News', icon: 'lucide:newspaper', to: '/regional-news', prefix: true },
  { key: 'search', label: 'Search', icon: 'lucide:search' },
  { key: 'menu', label: 'Menu', icon: 'lucide:menu' },
]

const activeIndex = computed(() => {
  const path = route.path.replace(/\/+$/, '') || '/'
  return ITEMS.findIndex(item =>
    item.to && (path === item.to || (item.prefix && path.startsWith(item.to + '/')))
    && !item.except?.some(e => path === e || path.startsWith(e + '/')))
})
// Where the puck last was, so it fades out in place (rather than jumping) when the page is in none of the sections.
const puckIndex = ref(Math.max(activeIndex.value, 0))
watch(activeIndex, (i) => {
  if (i >= 0) puckIndex.value = i
})
</script>

<template>
  <nav
    aria-label="Toolbar"
    class="st8-toolbar fixed inset-x-0 z-40 mx-auto w-[calc(100%-32px)] max-w-[420px] rounded-full p-1.5 lg:hidden"
  >
    <span
      aria-hidden="true"
      class="st8-toolbar__puck absolute top-1.5 bottom-1.5 left-1.5 rounded-full"
      :class="{ 'opacity-0': activeIndex < 0 }"
      :style="{ transform: `translateX(${puckIndex * 100}%)` }"
    />
    <ul class="relative grid grid-cols-6">
      <li v-for="(item, i) in ITEMS" :key="item.key">
        <NuxtLink
          v-if="item.to"
          :to="item.to"
          :aria-label="item.label"
          :aria-current="i === activeIndex ? 'page' : undefined"
          class="st8-toolbar__button"
          :class="{ 'is-active': i === activeIndex }"
        >
          <Icon :name="item.icon" class="size-[22px]" aria-hidden="true" />
        </NuxtLink>
        <button
          v-else-if="item.key === 'search'"
          type="button"
          aria-label="Search"
          aria-haspopup="dialog"
          :aria-expanded="searchOpen"
          class="st8-toolbar__button"
          @click="searchOpen = true"
        >
          <Icon :name="item.icon" class="size-[22px]" aria-hidden="true" />
        </button>
        <!-- Closing the menu returns focus here. -->
        <button
          v-else
          type="button"
          aria-label="Menu"
          aria-haspopup="dialog"
          :aria-expanded="menuOpen"
          class="st8-toolbar__button"
          @click="menuOpen = !menuOpen"
        >
          <Icon :name="item.icon" class="size-[22px]" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </nav>
</template>

<style>
@layer legacy {
  /* Liquid glass: a translucent white pill that blurs and saturates what scrolls under it, with a bright top edge and a
     soft navy shadow so it lifts off the page. Nearly opaque where backdrop blur is unsupported, so text behind it never
     reads through. */
  .st8-toolbar {
    bottom: calc(12px + env(safe-area-inset-bottom, 0px));
    background: rgb(255 255 255 / 0.55);
    -webkit-backdrop-filter: blur(20px) saturate(180%);
    backdrop-filter: blur(20px) saturate(180%);
    border: 1px solid rgb(255 255 255 / 0.65);
    box-shadow:
      0 10px 30px rgb(25 54 88 / 0.18),
      0 2px 6px rgb(25 54 88 / 0.08),
      inset 0 1px 0 rgb(255 255 255 / 0.9),
      inset 0 -1px 0 rgb(25 54 88 / 0.05);
  }
  @supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
    .st8-toolbar {
      background: rgb(255 255 255 / 0.96);
    }
  }

  /* The puck: one sixth of the pill wide (six buttons), moved a whole button-width at a time. The easing overshoots a little and
     settles, which is the "liquid" in it. */
  .st8-toolbar__puck {
    width: calc((100% - 12px) / 6);
    /* A brand tint over bright glass, so it shows over a white page; the icon on it stays navy for contrast. */
    background:
      linear-gradient(180deg, rgb(255 255 255 / 0.7), rgb(255 255 255 / 0.25)),
      color-mix(in srgb, var(--color-brand) 22%, transparent);
    border: 1px solid color-mix(in srgb, var(--color-brand) 35%, white);
    box-shadow:
      0 4px 12px rgb(25 54 88 / 0.14),
      inset 0 -1px 0 rgb(25 54 88 / 0.06);
    transition:
      transform 0.5s cubic-bezier(0.34, 1.4, 0.5, 1),
      opacity 0.25s ease-out;
  }

  .st8-toolbar__button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 48px;
    border-radius: 999px;
    color: rgb(25 54 88 / 0.7);
    transition: color 0.25s ease-out, transform 0.15s ease-out;
    -webkit-tap-highlight-color: transparent;
  }
  .st8-toolbar__button:active {
    transform: scale(0.92);
  }
  .st8-toolbar__button.is-active {
    color: var(--color-navy);
  }
  .st8-toolbar__button:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: -2px;
  }

  @media (prefers-reduced-motion: reduce) {
    .st8-toolbar__puck,
    .st8-toolbar__button {
      transition: none;
    }
  }
}
</style>
