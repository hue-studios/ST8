<script setup lang="ts">
// The page's route name is a class on the container (`index`, `economic-development-programs`, …): the Sass keys page
// treatments off it. It replaces the Vuex store's `page`, set by the old `pages` middleware.
const route = useRoute()
const page = computed(() => String(route.name ?? ''))

const menuOpen = ref(false)
</script>

<template>
  <div class="container" :class="page">
    <LayoutPageHeader :class="{ home: page === 'index' }" />
    <div id="page-container" class="page-container">
      <slot />
      <LayoutPageFooter />
    </div>

    <LayoutMobileNav v-model:open="menuOpen" />
    <!-- The phone menu's button (fixed, bottom right, under 1024px). A real button so it can be reached with Tab, opened
         with Enter or Space, and announced as "Menu, button, collapsed/expanded"; closing the menu returns focus here. -->
    <button
      id="nav-btn"
      type="button"
      aria-label="Menu"
      aria-haspopup="dialog"
      :aria-expanded="menuOpen"
      :class="{ open: menuOpen }"
      @click="menuOpen = !menuOpen"
    >
      <span id="nav-icon" aria-hidden="true"><span /> <span /> <span /></span>
    </button>
    <div id="mobile-toolbar">
      <NuxtLink to="/regional-news/">News</NuxtLink>
      <NuxtLink to="/economic-development-initiatives/">Initiatives</NuxtLink>
    </div>
    <LayoutResourceRequestDialog />
    <LayoutSearchDialog />
  </div>
</template>

<style lang="scss">
@use '~/assets/scss/layout/mobileNavBtn';
@use '~/assets/scss/layout/mobileToolbar';
</style>
