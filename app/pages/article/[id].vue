<template>
  <div class="article-detail">
    <div class="container">
      <div class="article-layout">
        <aside class="article-sidebar">
          <ArticleToc :items="article?.toc || []" />
        </aside>
        <div class="article-main">
          <BaseCard class="detailCard" tag="article">
            <h1 class="title">
              <span v-if="article?.pinned" class="pin-mark">{{ $t('pages.article.pinned') }}</span>
              {{ article?.title }}
            </h1>
            <div class="meta">
              <span class="meta-item category">{{ articleCategory }}</span>
              <span class="meta-item">{{ timeText }}</span>
              <template v-if="(article?.tags || []).length">
                <span class="meta-item meta-tag-icon"><BaseIcon name="tag" /></span>
                <span
                  v-for="tag in article?.tags || []"
                  :key="tag"
                  class="meta-item"
                  >{{ tag }}</span
                >
              </template>
            </div>
            <div class="markdown-body" v-html="articleHtml"></div>
            <div class="prev-next">
              <div class="item prev" v-if="article?.prev">
                <NuxtLink
                  :to="localePath('/article/' + article.prev.id)"
                  class="link"
                  >{{ $t("pages.article.articleDetail.prev") }}：{{
                    article.prev.title
                  }}</NuxtLink
                >
              </div>
              <div class="item next" v-if="article?.next">
                <NuxtLink
                  :to="localePath('/article/' + article.next.id)"
                  class="link"
                  >{{ $t("pages.article.articleDetail.next") }}：{{
                    article.next.title
                  }}</NuxtLink
                >
              </div>
            </div>
          </BaseCard>
          <footer class="article-author">
            <NuxtLink :to="localePath('/about')" class="author-avatar" aria-label="plankbevelen">
              <img src="/img/avatar.webp?v=20260822" alt="" width="56" height="56" loading="lazy" decoding="async" />
            </NuxtLink>
            <div><NuxtLink :to="localePath('/about')">plankbevelen</NuxtLink><p>{{ $t('blogger.profession') }}</p></div>
          </footer>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from "vue";
import { useRoute } from "#imports";
import { useAsyncData, navigateTo, createError, showError } from "nuxt/app";
import { formatDateTime } from "@/utils/format";
import { articleDataKey, loadArticle, prefetchArticle, readArticleCache } from "@/utils/article-payload";
import { toApiError } from "@/utils/api-error";
import { useArticleSeo } from "@/composables/useSeo";

const { t } = useI18n();
const route = useRoute();
const localePath = useLocalePath();

// Keep this page's request key stable while the next page is mounting.
definePageMeta({ key: route => route.path });
const articleId = String(route.params.id || "");
const id = computed(() => articleId);
if (!id.value) {
  await navigateTo(localePath('/article'), { replace: true });
}

const { data: detailData, error } = await useAsyncData(
  () => articleDataKey(id.value),
  async () => {
    const rid = id.value;
    if (!rid) {
      throw createError({ statusCode: 400, statusMessage: "Bad Request", message: "参数错误" });
    }
    try {
      return await loadArticle(rid);
    } catch (error) {
      const failure = toApiError(error);
      throw createError({ statusCode: failure.status, message: failure.message });
    }
  },
  {
    getCachedData: (key) => readArticleCache(key),
  },
);
if (error.value) throw createError(error.value);
watch(error, failure => { if (failure) showError(failure); });

const article = computed(() => detailData.value || null);
const timeText = computed(() =>
  formatDateTime(article.value?.updateTime || article.value?.createTime || ""),
);
const articleHtml = computed(() => String(article.value?.html || ""));

if (import.meta.client) {
  watch(article, (value) => {
    const warmNeighbors = () => {
      if (value?.prev?.id) void prefetchArticle(String(value.prev.id))
      if (value?.next?.id) void prefetchArticle(String(value.next.id))
    }
    if (typeof requestIdleCallback === "function") requestIdleCallback(warmNeighbors)
    else setTimeout(warmNeighbors, 200)
  }, { immediate: true })
}

const articleCategory = computed(() => article.value?.category || "");

useArticleSeo({
  id,
  title: computed(() => article.value?.title),
  excerpt: computed(() => article.value?.excerpt),
  cover: computed(() => article.value?.cover),
  tags: computed(() => article.value?.tags || []),
  createTime: computed(() => article.value?.createTime),
  updateTime: computed(() => article.value?.updateTime),
});
</script>

<style lang="less" scoped>
.article-detail {
  min-height: 100vh;
  padding-top: @header-height;
  .container {
    padding-top: var(--layout-page-padding);
    padding-bottom: var(--layout-page-padding);
  }
}
.article-layout { display: grid; grid-template-columns: 200px minmax(0, 1fr); gap: var(--reading-column-gap); align-items: stretch; }
.article-sidebar, .article-main { min-width: 0; }
.article-author { display: flex; align-items: center; gap: 16px; margin: 24px; padding-top: 24px; border-top: 1px solid var(--border-color); font-size: var(--font-ui); }
.article-author a { color: var(--text-color); text-decoration: none; font-weight: 600; }
.article-author p { margin: 4px 0 0; color: var(--secondary-color); font-size: var(--font-caption); }
.author-avatar img { display: block; width: 56px; height: 56px; border-radius: 50%; }
:deep(.markdown-body :is(h1,h2,h3,h4,h5,h6)) { scroll-margin-top: calc(var(--layout-sticky-top) + 16px); }
@media (max-width: @screen-lg) {
  .article-layout { display: block; }
  .article-sidebar { position: sticky; top: calc(@header-height + 8px); z-index: 20; margin-bottom: 24px; }
  .article-author { margin-inline: 0; }
  :deep(.markdown-body :is(h1,h2,h3,h4,h5,h6)) { scroll-margin-top: calc(var(--layout-sticky-top) + 56px); }
}
.detailCard {
  :deep(.card-content) {
    padding: var(--card-padding);
  }
}
.title {
  font-size: @font-size-xxl;
  font-weight: 700;
  color: var(--text-color);
  margin-bottom: @space-3xl;
  text-align: center;
}

.pin-mark {
  display: inline-block;
  margin-right: @space-xs;
  padding: 0 @space-2xs;
  border: 1px solid var(--primary-color);
  border-radius: @small-border-radius;
  color: var(--primary-color);
  font-size: @font-size-xs;
  font-weight: 500;
  line-height: 1.6;
  vertical-align: 4px;
}
// 容器不用 flex，交给行内流：片段像段落里的词一样逐个折行，
// 不会因为宽度不够就让整项掉到下一行、上一行留大片空白
.meta {
  text-align: center;
  line-height: 1.9;
  color: var(--secondary-color);
  font-size: @font-size-sm;
  margin-bottom: @space-5xl;
  padding-bottom: @space-3xl;
  border-bottom: 1px solid var(--border-color);

  .meta-item {
    display: inline-flex;
    align-items: center;
    vertical-align: middle;
    gap: @space-2xs;
    white-space: nowrap;
    margin: 0 @space-xs;
  }

  .category {
    color: var(--primary-color);
  }

  // 标签图标是后面这串标签的引导符，贴近第一个标签
  .meta-tag-icon {
    margin-right: 0;
  }
}
.prev-next {
  margin-top: @space-5xl;
  padding-top: @space-3xl;
  border-top: 1px solid var(--border-color);
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-6);
  width: 100%;
  justify-content: space-between;
  .item {
    min-width: 0;
    line-height: 1.6;
    overflow-wrap: anywhere;
    font-size: @font-size-sm;
    color: var(--secondary-color);
    .link {
      color: var(--text-color);
      text-decoration: none;
      transition: color @transition-base;
      &:hover {
        color: var(--primary-color);
        text-decoration: underline;
        text-underline-offset: 3px;
      }
    }
  }
}
@media (max-width: @screen-md) { .prev-next { grid-template-columns: 1fr; } }
</style>
