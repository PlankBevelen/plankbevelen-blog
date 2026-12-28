<template>
  <div v-image-placeholder class="public-site">
  <LayoutDefaultHeader />
  <main id="main" :aria-busy="isLoading">
    <BasePageSkeleton v-if="isLoading" />
    <div v-show="!isLoading" class="page-content"><slot /></div>
  </main>
  <LayoutDefaultFooter />
  <ClientOnly>
    <el-backtop :right="24" :bottom="24" :visibility-height="480">
      <BaseIcon name="arrow-up" />
    </el-backtop>
  </ClientOnly>
  </div>
</template>

<script setup lang="ts">
import { useLoadingIndicator } from '#imports'
import { computed, onBeforeUnmount, ref } from 'vue'
import '@/assets/css/public.less'

const { isLoading: indicatorLoading } = useLoadingIndicator({ throttle: 0, hideDelay: 0 })
const changingPage = ref(false)
const router = useRouter()
const removeGuard = router.beforeEach((to, from) => {
  // Hash-only navigation must leave the headings visible for scrolling.
  changingPage.value = to.path !== from.path || JSON.stringify(to.query) !== JSON.stringify(from.query)
})
const removeLoadingHook = useNuxtApp().hook('page:loading:end', () => { changingPage.value = false })
const isLoading = computed(() => changingPage.value && indicatorLoading.value)
onBeforeUnmount(() => {
  removeGuard()
  removeLoadingHook()
})
</script>

