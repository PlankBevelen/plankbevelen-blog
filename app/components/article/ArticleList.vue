<template>
  <div class="article-list">
    <div class="list" v-if="pending">
      <BaseCard v-for="i in 5" :key="i" class="article-skeleton">
        <el-skeleton animated>
          <template #template>
            <el-skeleton-item variant="h1" style="width: 60%; margin-bottom: 12px" />
            <div style="display: flex; gap: 8px; margin-bottom: 12px">
              <el-skeleton-item variant="text" style="width: 80px" />
              <el-skeleton-item variant="text" style="width: 120px" />
              <el-skeleton-item variant="text" style="width: 120px" />
            </div>
            <el-skeleton-item variant="text" />
            <el-skeleton-item variant="text" style="width: 80%" />
          </template>
        </el-skeleton>
      </BaseCard>
    </div>
    <div class="list" v-else-if="articles.length">
      <ArticleDesc v-for="item in articles" :key="item.id" :article="item" />
    </div>
    <BaseCard v-else>
      <p class="empty">{{ $t('pages.article.empty') }}</p>
    </BaseCard>
    <BasePagination
      :total="total"
      :page="page"
      :page-size="pageSize"
      @page-change="emit('page-change', $event)"
    />
  </div>
</template>

<script lang="ts" setup>
import type { Article } from '@/types/data/article'
import ArticleDesc from './ArticleDesc.vue'

defineProps({
  articles: {
    type: Array as () => Article[],
    default: () => [],
  },
  total: {
    type: Number,
    default: 0,
  },
  page: {
    type: Number,
    default: 1,
  },
  pageSize: {
    type: Number,
    default: 10,
  },
  pending: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits<{
  'page-change': [page: number]
}>()
</script>

<style scoped lang="less">
.article-list {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
}
.list {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.article-skeleton { border: 0; border-bottom: 1px solid var(--border-color); border-radius: 0; box-shadow: none; }
.article-skeleton :deep(.card-content) { padding: var(--space-8) 0; }
.empty {
  margin: 0;
  color: var(--secondary-color);
}
</style>
