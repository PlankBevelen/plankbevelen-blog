<template>
  <footer class="footer">
    <div class="container footer-content">
      <div class="footer-top"><NuxtLink class="footer-name" :to="localePath('/')" @click="leaveError($event, '/')">plankbevelen.</NuxtLink><p>{{ $t('footer.description') }}</p></div>
      <div class="footer-bottom">
        <p>© {{ year }} plankbevelen</p>
        <div class="footer-links"><NuxtLink :to="localePath('/privacy')" @click="leaveError($event, '/privacy')">{{ $t('pages.privacy.title') }}</NuxtLink><a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">{{ $t('footer.beian') }}</a></div>
      </div>
    </div>
  </footer>
</template>

<script setup lang="ts">
const year = new Date().getFullYear()
const localePath = useLocalePath()
const nuxtError = useError()
function leaveError(event: MouseEvent, path: string) {
  if (!nuxtError.value) return
  event.preventDefault()
  clearError({ redirect: localePath(path) })
}
</script>

<style lang="less" scoped>
.footer { background: var(--surface-color); padding: 40px 0 28px; color: var(--mute-color); }
.footer-top { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding-bottom: 28px; }
.footer-name { font-size: 16px; font-weight: 600; color: var(--text-color); text-decoration: none; letter-spacing: -.5px; }
.footer-top p { font-size: 12px; }
.footer-bottom { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-top: 22px; border-top: 1px solid var(--border-color); font-size: 11px; }
.footer-links { display: flex; flex-wrap: wrap; gap: 20px; }
.footer-links a { color: var(--mute-color); text-decoration: none; }
.footer-links a:hover { color: var(--text-color); }
@media (max-width: 768px) {
  .footer { padding-top: 32px; }
  .footer-top, .footer-bottom { flex-direction: column; align-items: flex-start; gap: 16px; }
  .footer-links { gap: 16px; }
}
</style>
