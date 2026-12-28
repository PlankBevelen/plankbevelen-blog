<template>
  <BaseCard class="contact-card">
    <template #header>{{ $t('contact.title') }}</template>
    <ul class="contact-grid">
      <li v-for="item in contactList" :key="item.icon" class="contact-item">
        <BaseIcon :name="item.icon" class="icon-wrap" />
        <span class="meta">
          <span class="label">{{ item.label }}</span>
          <span class="value">{{ item.value }}</span>
        </span>
      </li>
    </ul>
  </BaseCard>
</template>

<script setup lang="ts">
const contactList = [
  {
    icon: 'gmail' as const,
    label: $t('contact.email'),
    value: 'plankbevelen@gmail.com',
  },
  {
    icon: 'wechat' as const,
    label: $t('contact.wechat'),
    value: 'PlankBevelen',
  },
  {
    icon: 'github' as const,
    label: 'GitHub',
    value: '@PlankBevelen',
  },
]
</script>

<style scoped lang="less">
.contact-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: @space-xl;
  margin: 0;
  padding: 0;
}

.contact-item {
  list-style: none;
  min-height: 86px;
  display: flex;
  align-items: center;
  border-radius: @large-border-radius;
  gap: @space-lg;
  border: 1px solid color-mix(in srgb, var(--primary-color) 22%, var(--border-color));
  padding: @space-xs @space-lg;
  text-decoration: none;
  transition: border-color @transition-fast ease, transform @transition-fast ease;
}

.icon-wrap {
  font-size: var(--font-section-title);
}

.meta {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: @space-2xs;
}

.label {
  color: var(--tertiary-color);
  font-size: @font-size-sm;
  line-height: 1.2;
}

.value {
  color: var(--text-color);
  font-size: @font-size-sm;
  line-height: 1.2;
  /* 换行 */
  word-break: break-word;
}

@media (max-width: @screen-tablet) {
  .contact-grid {
    grid-template-columns: 1fr;
  }
}
</style>
