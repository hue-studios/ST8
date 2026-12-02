<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { NavGroup } from '#shared/utils/navigation'
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from '~/components/ui/navigation-menu'

// ST8's desktop menu, on Reka's Navigation Menu. Each group heading is a real button: hovering opens its panel at once
// (and moving to another heading swaps panels with no close between), and click, tap, Enter or Space opens it too. Esc,
// a click outside, or the pointer leaving for 150ms closes it; arrow keys move between headings and into the panel.
// The panel hangs straight under its heading (the last group's from its right edge, so it stays on screen) as a small
// white card, one row per link with a line saying what is there.
//
//   <St8NavMenu :groups="NAV_GROUPS" active="now" />
//
// `hover: false` makes it click-only, the fallback if instant hover feels jumpy.
const props = withDefaults(defineProps<{
  groups: NavGroup[]
  /** The key of the group the current page belongs to; its heading shows green. */
  active?: string | null
  hover?: boolean
  class?: HTMLAttributes['class']
}>(), { active: null, hover: true })

// A link to the page already shown (or a hash on it) changes nothing the menu can see, so close it on select as well.
const open = ref('')
</script>

<template>
  <NavigationMenu
    v-model="open"
    :viewport="false"
    :delay-duration="0"
    :disable-hover-trigger="!props.hover"
    :class="cn('st8-nav-menu', props.class)"
    aria-label="Main"
  >
    <NavigationMenuList class="gap-1 xl:gap-3">
      <NavigationMenuItem v-for="(group, i) in props.groups" :key="group.key" :value="group.key">
        <NavigationMenuTrigger
          :class="cn(
            'st8-nav-menu__trigger relative h-9 rounded-full bg-transparent px-4 font-[family-name:var(--font-bold)] text-[12px] uppercase tracking-[0.3em] text-navy',
            'hover:bg-navy/5 hover:text-navy focus:bg-transparent focus:text-navy focus-visible:bg-navy/5 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
            'data-[state=open]:bg-navy/5 data-[state=open]:text-navy data-[state=open]:hover:bg-navy/5 data-[state=open]:focus:bg-navy/5',
            group.key === props.active && 'text-brand hover:text-brand focus:text-brand data-[state=open]:text-brand',
          )"
        >
          {{ group.label }}
        </NavigationMenuTrigger>
        <NavigationMenuContent
          :class="cn(
            'origin-top-left pt-2 group-data-[viewport=false]/navigation-menu:mt-0 group-data-[viewport=false]/navigation-menu:overflow-visible group-data-[viewport=false]/navigation-menu:rounded-none group-data-[viewport=false]/navigation-menu:border-0 group-data-[viewport=false]/navigation-menu:bg-transparent group-data-[viewport=false]/navigation-menu:p-0 group-data-[viewport=false]/navigation-menu:pt-2 group-data-[viewport=false]/navigation-menu:shadow-none group-data-[viewport=false]/navigation-menu:duration-100',
            i === props.groups.length - 1 && 'right-0 left-auto origin-top-right',
          )"
        >
          <ul class="w-[22rem] rounded-lg bg-white p-2 shadow-xl ring-1 ring-navy/10">
            <li v-for="link in group.links" :key="link.to">
              <NavigationMenuLink as-child>
                <NuxtLink
                  :to="link.to"
                  class="st8-nav-menu__link block rounded-md px-3 py-2.5 no-underline outline-none hover:bg-navy/5 focus:bg-navy/5 focus-visible:ring-2 focus-visible:ring-brand"
                  @click="open = ''"
                >
                  <span class="block font-[family-name:var(--font-bold)] text-[12px] leading-4 uppercase tracking-[0.25em] text-navy">{{ link.label }}</span>
                  <span class="mt-0.5 block font-[family-name:var(--font-light)] text-sm leading-snug text-navy/70">{{ link.description }}</span>
                </NuxtLink>
              </NavigationMenuLink>
            </li>
          </ul>
        </NavigationMenuContent>
      </NavigationMenuItem>
    </NavigationMenuList>
  </NavigationMenu>
</template>

<style>
@layer legacy {
  /* The drawn green line, kept as a short underline on the open heading. */
  .st8-nav-menu__trigger::after {
    content: '';
    position: absolute;
    left: 50%;
    bottom: 2px;
    width: 24px;
    margin-left: -12px;
    border-bottom: 1px solid var(--color-brand);
    transform: scaleX(0);
    transition: transform 0.15s ease-out;
  }
  .st8-nav-menu__trigger[data-state='open']::after {
    transform: scaleX(1);
  }
  .st8-nav-menu__link.router-link-exact-active span:first-child {
    color: var(--color-brand);
  }
  @media (prefers-reduced-motion: reduce) {
    .st8-nav-menu__trigger::after {
      transition: none;
    }
  }
}
</style>
