<template>
  <div class="public-site">
  <LayoutDefaultHeader />
  <main id="main">
    <slot />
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
import '@/assets/css/public.less'
</script>

