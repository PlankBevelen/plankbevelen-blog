<!-- 分类卡片 -->
<template>
  <BaseCard type="category">
    <template #header>
      {{ $t('category.title') }}
    </template>
    <ul class="categoryList">
      <li v-for="item in categoryList" :key="item.id">
        <button type="button" class="category-item" :class="{ 'is-active': activeCategory === item.name }" :aria-pressed="activeCategory === item.name" @click="onSelect(item)">
          <span class="name">{{ item.name }}</span>
          <span class="count">{{ item.count }}</span>
        </button>
      </li>
    </ul>
  </BaseCard>
</template>

<script setup lang="ts"> 
import type { Category } from '@/types/data/category'
import categoryService from '~/services/category'
import { ref, computed, onMounted } from 'vue'

const emit = defineEmits(['select'])

const props = defineProps({
    activeCategory: { type: String, default: '' },
    categories: {
        type: Array as () => Category[],
        default: () => []
    }
})

const fallback = ref<Category[]>([])
const categoryList = computed(() => {
    if (props.categories && props.categories.length > 0) return props.categories
    return fallback.value
})

onMounted(async () => {
    if (!props.categories || props.categories.length === 0) {
        try {
            fallback.value = (await categoryService.getCategories()) || []
        } catch {
            // ignore
        }
    }
})

function onSelect(item: Category) {
    emit('select', item)
}

</script>

<style scoped lang="less">
.categoryList {
    display: flex;
    flex-direction: column;
    gap: @space-base;
    .category-item {
        width: 100%;
        min-height: 40px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--text-color);
        text-align: start;
        font-family: inherit;
        display: flex;
        align-items: center;
        justify-content: space-between;            
        text-decoration: none;
        border-radius: @small-border-radius;
        padding: @space-xs @space-base;
        cursor: pointer;
        &:hover { background-color: var(--shallow-hover-bg-color); }
        &.is-active { background: var(--card-color); border-color: var(--border-color); }
        &:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
        .name {
            font-size: @font-size-sm;
        }
        .count {
            color: var(--tertiary-color);
            background-color: var(--mute-bg-color);
            padding: @space-2xs @space-base;
            border-radius: @small-border-radius;
            font-size: @font-size-2xs;
        }
    }
}
</style>
