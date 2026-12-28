<template>
  <BaseCard class="page-intro">
    <div class="header">
      <h1 class="title">{{ props.title }}</h1>
    </div>
    <div v-if="props.content" class="markdown-body" v-html="props.content"></div>
    <el-empty v-else :description="props.emptyText" />
  </BaseCard>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  title: string
  content: string
  emptyText?: string
}>(), {
  emptyText: '暂无页面内容'
})
</script>

<style scoped lang="less">
.page-intro {
  overflow: hidden;
}

.header {
  margin-bottom: var(--space-6);
}

.kicker {
  margin: 0 0 @space-xs;
  font-size: @font-size-xs;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--primary-color);
}

.title {
  margin: 0;
  font-size: var(--font-article-title);
  font-weight: 600;
  color: var(--text-color);
  line-height: var(--line-height-heading);
}
</style>
