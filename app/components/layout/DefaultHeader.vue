<template>
  <header class="header" @keydown.esc="mobileMenuOpen = false">
    <div class="header-wrapper container">
      <NuxtLink class="wordmark" :to="localePath('/')" @click="leaveError($event, localePath('/'))">plankbevelen<span aria-hidden="true">.</span></NuxtLink>
      <nav class="desktop-nav" :aria-label="$t('header.navigation')">
        <NuxtLink v-for="item in navList" :key="item.path" :to="localePath(item.path)" @click="leaveError($event, localePath(item.path))">{{ $t(item.key) }}</NuxtLink>
      </nav>
      <div class="controls">
        <button class="language-button" type="button" :aria-label="currentLocale === 'zh' ? 'Switch to English' : '切换到中文'" @click="changeLocale(currentLocale === 'zh' ? 'en' : 'zh')">{{ currentLocale === 'zh' ? 'EN' : '中' }}</button>
        <button class="icon-button" type="button" :aria-label="$t(themeSwitch ? 'header.lightMode' : 'header.darkMode')" @click="admin.setTheme(themeSwitch ? 'light' : 'dark')">
          <svg v-if="themeSwitch" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M20.5 13.1A8.5 8.5 0 0 1 10.9 3.5a8.5 8.5 0 1 0 9.6 9.6Z"/></svg>
        </button>
        <button class="icon-button menu-button" type="button" :aria-label="$t(mobileMenuOpen ? 'common.close' : 'header.navigation')" aria-controls="mobile-navigation" :aria-expanded="mobileMenuOpen" @click="mobileMenuOpen = !mobileMenuOpen">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path v-if="mobileMenuOpen" d="m6 6 12 12M6 18 18 6"/><path v-else d="M4 8h16M4 16h16"/></svg>
        </button>
      </div>
    </div>
    <nav v-if="mobileMenuOpen" id="mobile-navigation" class="mobile-nav" :aria-label="$t('header.navigation')">
      <NuxtLink v-for="item in navList" :key="item.path" :to="localePath(item.path)" @click="leaveError($event, localePath(item.path))">{{ $t(item.key) }}</NuxtLink>
    </nav>
  </header>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useAdminStore } from '@/stores/admin.store'

const admin = useAdminStore()
const { locale } = useI18n()
const route = useRoute()
const localePath = useLocalePath()
const switchLocalePath = useSwitchLocalePath()
const nuxtError = useError()
const themeSwitch = computed(() => admin.getTheme === 'dark')
const currentLocale = computed(() => locale.value === 'en' ? 'en' : 'zh')
const mobileMenuOpen = ref(false)
const navList = [
  { key: 'header.nav.home', path: '/' },
  { key: 'header.nav.article', path: '/article' },
  { key: 'header.nav.project', path: '/project' },
  { key: 'header.nav.friends', path: '/friends' },
  { key: 'header.nav.about', path: '/about' },
]

function leaveError(event: MouseEvent, path: string) {
  mobileMenuOpen.value = false
  if (!nuxtError.value) return
  event.preventDefault()
  clearError({ redirect: path })
}

async function changeLocale(next: 'en' | 'zh') {
  const target = switchLocalePath(next)
  if (!target) return
  mobileMenuOpen.value = false
  if (nuxtError.value) {
    clearError({ redirect: target })
    return
  }
  await navigateTo(target, { replace: true })
}

watch(locale, value => admin.setLocale(value === 'en' ? 'en' : 'zh'))
watch(() => route.fullPath, () => { mobileMenuOpen.value = false })
onMounted(() => {
  admin.initPreferences()
  admin.setLocale(currentLocale.value)
})
</script>

<style scoped lang="less">
.header {
  position: fixed;
  inset: 0 0 auto;
  height: @header-height;
  z-index: @z-header;
  background: color-mix(in srgb, var(--bg-color) 92%, transparent);
  backdrop-filter: blur(16px);
}
.header-wrapper { display: flex; align-items: center; justify-content: space-between; height: 100%; gap: var(--space-6); }
.wordmark { color: var(--text-color); text-decoration: none; font-size: var(--font-card-title); font-weight: 650; letter-spacing: -0.7px; white-space: nowrap; }
.wordmark span { color: var(--mute-color); }
.desktop-nav { display: flex; align-items: center; gap: var(--space-6); }
.desktop-nav a { color: var(--secondary-color); font-size: var(--font-ui); text-decoration: none; transition: color 0.2s; padding: var(--space-3) 0; }
.desktop-nav a:hover, .desktop-nav .router-link-active { color: var(--text-color); }
.desktop-nav .router-link-active { font-weight: 600; }
.controls { display: flex; align-items: center; gap: var(--space-2); }
.icon-button, .language-button { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; border: 0; border-radius: 50%; background: transparent; color: var(--secondary-color); cursor: pointer; }
.icon-button:hover, .language-button:hover { background: var(--mute-bg-color); color: var(--text-color); }
.icon-button svg { width: 18px; height: 18px; }
.language-button { font-size: var(--font-caption); font-weight: 600; }
.menu-button { display: none; }
.mobile-nav { display: none; }
@media (max-width: 768px) {
  .header-wrapper { gap: var(--space-3); }
  .wordmark { font-size: var(--font-lead); }
  .desktop-nav { display: none; }
  .menu-button { display: inline-flex; }
  .mobile-nav { display: flex; flex-direction: column; padding: var(--space-3) var(--layout-gutter) var(--space-6); background: var(--bg-color); border-bottom: 1px solid var(--border-color); }
  .mobile-nav a { padding: var(--space-4) 0; color: var(--secondary-color); text-decoration: none; font-size: var(--font-body); }
  .mobile-nav .router-link-active { color: var(--text-color); font-weight: 600; }
}
</style>
