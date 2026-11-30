<script setup lang="ts">
import { Toaster } from '~/components/ui/sonner'

// Mount once in app.vue. Trigger toasts with `toast()` from 'vue-sonner'. Colours follow the old iziToast look. On
// phones the toasts sit above the floating toolbar (layout/MobileToolbar).
</script>

<template>
  <Toaster position="bottom-right" rich-colors close-button :mobile-offset="{ bottom: 'calc(84px + env(safe-area-inset-bottom, 0px))' }" />
</template>
