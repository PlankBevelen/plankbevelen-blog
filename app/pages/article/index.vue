<template>
  <div class="article">
    <div class="container">
      <LayoutThreeColumn content-first>
        <template #left>
          <WidgetBlogger
            :articleCount="stats?.articles || 0"
            :categoryCount="stats?.categories || 0"
            :tagCount="stats?.tags || 0"
          />
          <WidgetRecordLink />
        </template>
        <template #middle>
          <BaseCard class="navBar">
            <div class="breadcrumb">
              <NuxtLink :to="localePath('/article')">{{
                $t("pages.article.title")
              }}</NuxtLink>
              <template v-if="breadcrumbSuffix">
                <span> / </span>
                <span>{{ breadcrumbSuffix }}</span>
              </template>
            </div>
            <div class="searchArea">
              <el-input
                v-model="keyword"
                :placeholder="$t('pages.article.search.placeholder')"
                clearable
              />
              <el-button type="primary" @click="onSearch">{{
                $t("pages.article.search.btn")
              }}</el-button>
            </div>
          </BaseCard>
          <ArticleList
            :articles="articles"
            :total="total"
            :page="listPage"
            :pending="listPending"
            @page-change="onPageChange"
          />
        </template>
        <template #right>
          <WidgetCategory
            :categories="homeData?.categories"
            @select="onSelectCategory"
          />
          <WidgetTag :tags="homeData?.tags" />
        </template>
      </LayoutThreeColumn>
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
import type { Category } from "@/types/data/category";

const { t } = useI18n();
const localePath = useLocalePath();
const route = useRoute();

const keyword = ref(String(route.query.q || ""));

const listQuery = computed(() => String(route.query.q || "").trim());
const categoryId = computed(() => String(route.query.categoryId || "").trim());
const categoryName = computed(() => String(route.query.category || "").trim());

const listPage = computed(() => {
  const n = Number(route.query.page || 1);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.floor(n);
});

const breadcrumbSuffix = computed(() => {
  const cat = categoryId.value
    ? homeData.value?.categories?.find((item) => String(item.id) === categoryId.value)?.name || categoryId.value
    : categoryName.value;
  if (cat) return cat;
  const q = String(route.query.q || "").trim();
  if (q) return q;
  return "";
});

// 不 await：服务端仍会等 onServerPrefetch，HTML 里带上侧栏；
// 客户端换页时 setup 立刻结束，不再把上一页留在屏幕上。
const { data: homeData } = useSidebarData();

const { data: listData, pending: listPending } = useAsyncData(
  () => `articles:${JSON.stringify([listPage.value, listQuery.value, categoryId.value, categoryName.value])}`,
  async () => {
    try {
      const res = await articleService.getArticles(
        listPage.value,
        10,
        listQuery.value || undefined,
        undefined,
        categoryId.value || undefined,
        categoryName.value || undefined,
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

const stats = computed(() => homeData.value?.stats || null);

const onSearch = async () => {
  await navigateTo({
    path: localePath("/article"),
    query: { q: keyword.value || undefined },
  });
};

const onSelectCategory = async (item: Category) => {
  await navigateTo({
    path: localePath("/article"),
    query: { categoryId: String(item.id) },
  });
};

const onPageChange = async (next: number) => {
  const query = { ...route.query };
  if (next > 1) query.page = String(next);
  else delete query.page;
  await navigateTo({
    path: localePath("/article"),
    query,
  });
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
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
.article {
  min-height: 100vh;
  padding-top: @header-height;
  .container {
    padding-top: @space-5xl;
    padding-bottom: @space-5xl;
  }
}
:deep(.navBar) {
  .card-content {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .breadcrumb {
    font-size: @font-size-md;
    font-weight: bold;
    line-height: normal;
    a {
      text-decoration: none;
      color: var(--text-color);
      &:hover {
        color: var(--primary-hover-color);
      }
    }
  }
  .searchArea {
    display: flex;
    align-items: center;
    gap: @space-base;
  }
}
</style>
