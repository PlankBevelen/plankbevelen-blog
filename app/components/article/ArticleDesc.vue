<template>
  <BaseCard class="article-desc" tag="article" @pointerenter="warmArticle">
    <div class="meta">
      <span class="category">{{ article.category }}</span>
      <span v-if="article.pinned" class="pin-mark">{{ $t('pages.article.pinned') }}</span>
      <time :datetime="article.createTime">{{ formatDate(article.createTime) }}</time>
    </div>
    <h2 class="title-wrapper">
      <NuxtLink :to="localePath('/article/' + article.id)" class="title">
        {{ article.title }}
      </NuxtLink>
    </h2>
    <p v-if="summary" class="excerpt">{{ summary }}</p>
    <div class="article-card-footer">
      <div class="tags">
        <span v-for="tag in (article.tags || []).slice(0, 2)" :key="tag">{{ tag }}</span>
      </div>
      <NuxtLink class="read-link" :to="localePath('/article/' + article.id)">
        {{ $t('pages.article.read') }}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6" /></svg>
      </NuxtLink>
    </div>
  </BaseCard>
</template>

<script lang="ts" setup>
import type { Article } from '@/types/data/article'
import { computed } from 'vue'
import { formatDate } from '@/utils/format'
import { prefetchArticle } from '@/utils/article-payload'

const localePath = useLocalePath()

const props = defineProps({
  article: {
    type: Object as () => Article,
    required: true,
  },
})

const summary = computed(() => String(props.article.excerpt || '').replace(/\s+/g, ' ').trim())

function warmArticle() {
  const articleId = String(props.article?.id || '')
  if (articleId) void prefetchArticle(articleId)
}
</script>

<style scoped lang="less">
.article-desc.card {
  border: 0;
  border-bottom: 1px solid var(--border-color);
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  &:last-child { border-bottom: 0; }
  :deep(.card-content) { padding: var(--space-8) 0; }
}
.meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-3);
  margin-bottom: var(--space-3);
  font-size: var(--font-caption);
  line-height: var(--line-height-ui);
  color: var(--secondary-color);
  time { margin-left: auto; white-space: nowrap; }
}
.category { font-weight: 500; color: var(--secondary-color); }
.pin-mark { padding: 2px var(--space-2); border-radius: 4px; background: var(--surface-color); color: var(--secondary-color); }
.title-wrapper { margin: 0 0 var(--space-3); }
.title {
  display: inline;
  font-size: var(--font-article-card-title);
  line-height: 1.35;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--text-color);
  text-decoration: none;
  overflow-wrap: anywhere;
  &:hover { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.15em; }
}
.excerpt {
  margin: 0;
  font-size: var(--font-body);
  line-height: 1.7;
  color: var(--secondary-color);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
  overflow-wrap: anywhere;
}
.article-card-footer { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-5); }
.tags { display: flex; flex-wrap: wrap; gap: var(--space-2); font-size: var(--font-caption); line-height: var(--line-height-ui); color: var(--mute-color); }
.tags span { padding: var(--space-1) var(--space-2); border-radius: 6px; background: var(--surface-color); }
.read-link { display: inline-flex; align-items: center; min-height: 32px; gap: var(--space-2); font-size: var(--font-ui); line-height: var(--line-height-ui); color: var(--text-color); font-weight: 500; text-decoration: none; }
.read-link svg { transition: transform 0.15s; }
.read-link:hover svg { transform: translateX(3px); }
@media (prefers-reduced-motion: reduce) { .read-link svg { transition: none; } }
@media (max-width: @screen-md) { .read-link { min-height: var(--control-height); } }
</style>
