<template>
  <div class="page-skeleton container" role="status" :aria-label="$t('common.loading')" aria-busy="true">
    <div class="skeleton-heading" aria-hidden="true"></div>
    <div v-for="row in 4" :key="row" class="skeleton-card" aria-hidden="true">
      <span></span><span></span><span></span>
    </div>
  </div>
</template>

<style scoped lang="less">
.page-skeleton { padding-top: calc(@header-height + 48px); padding-bottom: 48px; }
.skeleton-heading, .skeleton-card span {
  display: block;
  border-radius: 6px;
  background: var(--surface-color);
  animation: loading-pulse 1.4s ease-in-out infinite;
}
.skeleton-heading { width: 45%; height: 32px; margin-bottom: 40px; }
.skeleton-card { padding: 24px 0; border-bottom: 1px solid var(--border-color); }
.skeleton-card span { height: 16px; margin-bottom: 12px; }
.skeleton-card span:first-child { width: 65%; height: 24px; }
.skeleton-card span:last-child { width: 40%; margin-bottom: 0; }
@keyframes loading-pulse { 50% { opacity: .4; } }
@media (prefers-reduced-motion: reduce) {
  .skeleton-heading, .skeleton-card span { animation: none; }
}
</style>
