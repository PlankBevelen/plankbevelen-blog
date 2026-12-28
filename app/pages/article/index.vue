<template>
  <div class="article">
    <div class="container">
      <header class="article-heading">
            <div class="heading-copy">
              <h1>
              <NuxtLink :to="localePath('/article')">{{
                $t("pages.article.title")
              }}</NuxtLink>
              </h1>
              <p v-if="breadcrumbSuffix" class="filter-caption">{{ listCategory ? $t('category.title') : $t('pages.article.search.btn') }} · {{ breadcrumbSuffix }}</p>
            </div>
            <form class="searchArea" role="search" @submit.prevent="onSearch">
              <el-input
                v-model="keyword"
                :placeholder="$t('pages.article.search.placeholder')"
                :aria-label="$t('pages.article.search.placeholder')"
                clearable
              />
              <el-button type="primary" native-type="submit">{{
                $t("pages.article.search.btn")
              }}</el-button>
              <el-button id="article-filter-toggle" class="filter-toggle" native-type="button" aria-controls="article-filter-panel" :aria-expanded="filtersOpen" @click="filtersOpen = !filtersOpen">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4" /></svg>
                {{ $t('pages.article.filters') }}
              </el-button>
            </form>
      </header>
      <div class="article-index-layout" :class="{ 'filters-open': filtersOpen }">
        <aside id="article-filter-panel" class="article-filters" :class="{ 'is-open': filtersOpen }">
          <WidgetCategory
            :categories="homeData?.categories"
            :active-category="listCategory"
            @select="onSelectCategory"
          />
          <BaseCard v-if="homeData?.tags?.length" class="filter-tag-card">
            <template #header>{{ $t('blogger.stats.tags') }}</template>
            <nav class="filter-tags" :aria-label="$t('blogger.stats.tags')">
              <NuxtLink v-for="tag in homeData.tags.slice(0, 15)" :key="tag.name"
                :to="listQuery === tag.name ? localePath('/article') : localePath({ path: '/article', query: { q: tag.name } })"
                :class="{ active: listQuery === tag.name }" :aria-current="listQuery === tag.name ? 'true' : undefined" @click="onTagSelect">
                {{ tag.name }}
              </NuxtLink>
            </nav>
          </BaseCard>
        </aside>
        <section class="article-results" :aria-label="$t('pages.article.title')">
          <ArticleList
            :articles="articles"
            :total="total"
            :page="listPage"
            :pending="listPending"
            @page-change="onPageChange"
          />
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useRoute } from "vue-router";
import { navigateTo, useAsyncData } from "nuxt/app";
import { usePageSeo } from "@/composables/useSeo";
import { useSidebarData } from "@/composables/useSidebarData";
import articleService from "@/services/article";
import type { Article } from "@/types/data/article";

const { t } = useI18n();
const localePath = useLocalePath();
const route = useRoute();

const keyword = ref(String(route.query.q || ""));
const filtersOpen = ref(false);

const listCategory = computed(() => String(route.query.category || "").trim());
const listQuery = computed(() => String(route.query.q || "").trim());

const listPage = computed(() => {
  const n = Number(route.query.page || 1);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.floor(n);
});

const breadcrumbSuffix = computed(() => {
  const cat = String(route.query.category || "");
  if (cat) return cat;
  const q = String(route.query.q || "").trim();
  if (q) return q;
  return "";
});

// 不 await：服务端仍会等 onServerPrefetch，HTML 里带上侧栏；
// 客户端换页时 setup 立刻结束，不再把上一页留在屏幕上。
const { data: homeData } = useSidebarData();

const { data: listData, pending: listPending } = useAsyncData(
  () => `articles:${JSON.stringify([listPage.value, listCategory.value, listQuery.value])}`,
  async () => {
    try {
      const res = await articleService.getArticles(
        listPage.value,
        10,
        listQuery.value || undefined,
        undefined,
        listCategory.value || undefined,
      );
      return {
        data: (res.data || []) as Article[],
        total: Number(res.total || 0),
      };
    } catch {
      return { data: [] as Article[], total: 0 };
    }
  },
);

const articles = computed(() => listData.value?.data || []);
const total = computed(() => Number(listData.value?.total || 0));

function revealResults() {
  filtersOpen.value = false;
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
}

function onTagSelect(event: MouseEvent) {
  if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) revealResults();
}

const onSearch = async () => {
  await navigateTo({
    path: localePath("/article"),
    query: { category: listCategory.value || undefined, q: keyword.value || undefined },
  });
  revealResults();
};

const onSelectCategory = async (item: any) => {
  await navigateTo({
    path: localePath("/article"),
    query: { category: listCategory.value === item.name ? undefined : item.name },
  });
  revealResults();
};

const onPageChange = async (next: number) => {
  const query = { ...route.query };
  if (next > 1) query.page = String(next);
  else delete query.page;
  await navigateTo({
    path: localePath("/article"),
    query,
  });
  revealResults();
};

watch(
  () => route.query.q,
  (val) => {
    keyword.value = String(val || "");
  },
);

// SEO：canonical 由 app.vue 统一处理
usePageSeo({
  title: t("pages.article.title"),
  description: t("pages.article.meta.description"),
});
</script>

<style lang="less" scoped>
.article { min-height: 100vh; padding-top: @header-height; }
.article > .container { padding-block: var(--layout-page-padding); }
.article-heading { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--space-6); padding-bottom: var(--space-6); border-bottom: 1px solid var(--border-color); }
.heading-copy { min-width: 0; }
.heading-copy h1 { margin: 0; font-size: var(--font-page-title); line-height: 1.2; font-weight: 600; letter-spacing: -0.025em; }
.heading-copy a { color: var(--text-color); text-decoration: none; }
.filter-caption { margin-top: var(--space-2); font-size: var(--font-ui); color: var(--secondary-color); overflow-wrap: anywhere; }
.searchArea { display: flex; align-items: center; gap: var(--space-2); width: min(100%, 320px); }
.searchArea :deep(.el-input) { min-width: 0; }
.filter-toggle { display: none; }
.filter-toggle svg { margin-right: var(--space-1); }
.article-index-layout { display: grid; grid-template-columns: minmax(0, 1fr) 240px; grid-template-areas: 'results filters'; gap: var(--reading-column-gap); align-items: start; }
.article-results { grid-area: results; min-width: 0; }
.article-filters { grid-area: filters; display: flex; flex-direction: column; gap: var(--space-5); padding-top: var(--space-8); position: sticky; top: var(--layout-sticky-top); }
.article-filters :deep(.card) { background: var(--surface-color); border: 0; border-radius: 16px; }
.article-filters :deep(.card-header) { padding: var(--space-5) var(--space-5) 0; font-size: var(--font-ui); }
.article-filters :deep(.card-content) { padding: var(--space-5); }
.filter-tags { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.filter-tags a { padding: var(--space-1) var(--space-2); border: 1px solid transparent; border-radius: 6px; font-size: var(--font-caption); line-height: var(--line-height-ui); color: var(--secondary-color); background: var(--card-color); text-decoration: none; }
.filter-tags a:hover, .filter-tags a.active { border-color: var(--primary-color); color: var(--text-color); }
@media (max-width: @screen-lg) { .filter-toggle { display: inline-flex; }.article-index-layout { grid-template-columns: 1fr; grid-template-areas: 'results'; }.article-index-layout.filters-open { grid-template-areas: 'filters' 'results'; }.article-filters { position: static; padding-block: var(--space-6); display: none; grid-template-columns: repeat(2,minmax(0,1fr)); }.article-filters.is-open { display: grid; } }
@media (max-width: @screen-md) { .article-heading { align-items: flex-start; }.searchArea { width: 100%; }.article-filters { grid-template-columns: 1fr; } }
</style>
