<template>
  <nav v-if="items.length" class="article-toc" :aria-label="$t('toc.title')" @keydown.esc.prevent="closeMenu">
    <h2 class="toc-title">{{ $t('toc.title') }} <span>{{ items.length }}</span></h2>
    <button ref="toggle" type="button" class="toc-toggle" :aria-expanded="expanded" :aria-controls="panelId" @click="expanded = !expanded">
      <span>{{ $t('toc.title') }}</span>
      <span class="toc-current">{{ currentTitle }}</span>
      <span aria-hidden="true">{{ expanded ? '−' : '+' }}</span>
    </button>
    <div :id="panelId" ref="panel" class="toc-panel" :class="{ 'is-open': expanded }">
      <ol class="toc-list">
        <li v-for="item in items" :key="item.id" :style="{ '--toc-level': Math.min(3, Math.max(0, item.level - minLevel)) }">
          <a :href="`#${item.id}`" :class="{ active: activeId === item.id }" :aria-current="activeId === item.id ? 'location' : undefined" @click="selectHeading(item, $event)">
            {{ item.title }}
          </a>
        </li>
      </ol>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { ArticleTocItem } from '@/types/data/article'

const props = defineProps<{ items: ArticleTocItem[] }>()
const router = useRouter()
const panelId = `toc-${useId()}`
const panel = ref<HTMLElement | null>(null)
const toggle = ref<HTMLButtonElement | null>(null)
const expanded = ref(false)
const activeId = ref('')
const minLevel = computed(() => Math.min(...props.items.map(item => item.level)))
const currentTitle = computed(() => props.items.find(item => item.id === activeId.value)?.title || props.items[0]?.title || '')
let headings: HTMLElement[] = []
let frame = 0
let mounted = false
let pendingHeading = ''
let removePageHook: (() => void) | undefined

function updateActive() {
  frame = 0
  // The global loading shell temporarily hides the page during navigation.
  if (!headings[0]?.getClientRects().length) return
  const headerBottom = document.querySelector('.header')?.getBoundingClientRect().bottom || 80
  const menuBottom = window.matchMedia('(max-width: 1024px)').matches ? toggle.value?.getBoundingClientRect().bottom || 0 : 0
  const offset = Math.max(headerBottom, menuBottom) + 40
  let current = headings[0]?.id || ''
  for (const heading of headings) {
    if (heading.getBoundingClientRect().top > offset) break
    current = heading.id
  }
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) current = headings.at(-1)?.id || current
  activeId.value = current
}

function scheduleUpdate() {
  if (!frame) frame = requestAnimationFrame(updateActive)
}

async function bindHeadings() {
  if (!mounted) return
  await nextTick()
  headings = props.items.map(item => document.getElementById(item.id)).filter((el): el is HTMLElement => !!el)
  expanded.value = false
  scrollToPendingHeading()
  updateActive()
}

function closeMenu() {
  if (!expanded.value) return
  expanded.value = false
  toggle.value?.focus({ preventScroll: true })
}

function scrollToPendingHeading() {
  const heading = pendingHeading ? document.getElementById(pendingHeading) : null
  if (!heading?.getClientRects().length) return
  pendingHeading = ''
  heading.scrollIntoView({
    block: 'start',
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  })
}

async function selectHeading(item: ArticleTocItem, event: MouseEvent) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  activeId.value = item.id
  pendingHeading = item.id
  closeMenu()
  const route = router.currentRoute.value
  await router.push({ path: route.path, hash: `#${item.id}`, query: route.query })
  await nextTick()
  scrollToPendingHeading()
}

watch(activeId, async () => {
  await nextTick()
  const list = panel.value
  const active = list?.querySelector<HTMLElement>('a[aria-current="location"]')
  if (!list || !active || !list.getClientRects().length) return
  const bounds = list.getBoundingClientRect()
  const item = active.getBoundingClientRect()
  // Scroll only the directory, never the reader's document.
  if (item.top < bounds.top) list.scrollTop -= bounds.top - item.top + 8
  else if (item.bottom > bounds.bottom) list.scrollTop += item.bottom - bounds.bottom + 8
})
watch(() => props.items, bindHeadings)
onMounted(() => {
  mounted = true
  const hash = window.location.hash.slice(1)
  if (props.items.some(item => item.id === hash)) pendingHeading = hash
  removePageHook = useNuxtApp().hook('page:loading:end', () => {
    void nextTick(() => requestAnimationFrame(() => { scrollToPendingHeading(); updateActive() }))
  })
  void bindHeadings()
  window.addEventListener('scroll', scheduleUpdate, { passive: true })
  window.addEventListener('resize', scheduleUpdate, { passive: true })
})
onBeforeUnmount(() => {
  mounted = false
  removePageHook?.()
  window.removeEventListener('scroll', scheduleUpdate)
  window.removeEventListener('resize', scheduleUpdate)
  cancelAnimationFrame(frame)
})
</script>

<style scoped lang="less">
.article-toc {
  position: sticky;
  top: var(--layout-sticky-top);
  max-height: calc(100vh - var(--layout-sticky-top) - 24px);
  max-height: calc(100dvh - var(--layout-sticky-top) - 24px);
  display: flex;
  flex-direction: column;
  border-left: 1px solid var(--border-color);
  background: var(--bg-color);
}
.toc-title { margin: 0; padding: 8px 16px 12px; font-size: var(--font-ui); font-weight: 600; }
.toc-title span { margin-left: var(--space-2); font-size: var(--font-caption); font-weight: 400; color: var(--tertiary-color); }
.toc-toggle { display: none; }
.toc-panel { min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--tertiary-color) transparent; }
.toc-list { list-style: none; margin: 0; padding: 0 8px 8px; }
.toc-list li { margin: 0; padding: 0; }
.toc-list a {
  display: block;
  padding: var(--space-2) var(--space-2) var(--space-2) calc(var(--space-2) + var(--toc-level) * var(--space-3));
  border-radius: 5px;
  color: var(--secondary-color);
  text-decoration: none;
  font-size: var(--font-ui);
  line-height: var(--line-height-ui);
  overflow-wrap: anywhere;
}
.toc-list a:hover { color: var(--text-color); background: var(--surface-color); }
.toc-list a.active { color: var(--primary-color); background: var(--surface-color); font-weight: 600; }
@media (max-width: @screen-lg) {
  .article-toc { position: relative; border: 1px solid var(--border-color); border-radius: 8px; top: auto; max-height: none; }
  .toc-title { display: none; }
  .toc-toggle { display: flex; width: 100%; align-items: center; gap: 12px; padding: 12px; border: 0; background: transparent; color: var(--text-color); cursor: pointer; font-size: var(--font-ui); text-align: left; }
  .toc-current { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--secondary-color); }
  .toc-panel { display: none; max-height: calc(100dvh - var(--layout-sticky-top) - 90px); }
  .toc-panel.is-open { display: block; }
}
</style>
