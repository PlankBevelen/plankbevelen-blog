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
.footer { background: var(--surface-color); padding: var(--space-8) 0 var(--space-6); color: var(--mute-color); line-height: var(--line-height-ui); }
.footer-top { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); padding-bottom: var(--space-6); }
.footer-name { font-size: var(--font-body); font-weight: 600; color: var(--text-color); text-decoration: none; letter-spacing: -.5px; }
.footer-top p { font-size: var(--font-caption); }
.footer-bottom { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); padding-top: var(--space-6); border-top: 1px solid var(--border-color); font-size: var(--font-caption); }
.footer-links { display: flex; flex-wrap: wrap; gap: var(--space-5); }
.footer-links a { color: var(--mute-color); text-decoration: none; }
.footer-links a:hover { color: var(--text-color); }
@media (max-width: 768px) {
  .footer { padding-top: var(--space-8); }
  .footer-top, .footer-bottom { flex-direction: column; align-items: flex-start; gap: var(--space-4); }
  .footer-links { gap: var(--space-4); }
}
</style>
