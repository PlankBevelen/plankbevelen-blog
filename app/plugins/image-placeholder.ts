import type { ObjectDirective } from 'vue'

// Capture image events on the container, including images inserted by v-html.
const cleanups = new WeakMap<HTMLElement, () => void>()
const directive: ObjectDirective<HTMLElement> = {
  mounted(root) {
    const sync = (image: HTMLImageElement) => {
      if (image.loading !== 'lazy') return
      image.dataset.imageState = image.complete
        ? (image.naturalWidth ? 'loaded' : 'error')
        : 'pending'
    }
    const scan = (node: Node) => {
      if (!(node instanceof Element)) return
      if (node instanceof HTMLImageElement) sync(node)
      node.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach(sync)
    }
    const settle = (event: Event) => {
      if (event.target instanceof HTMLImageElement) sync(event.target)
    }
    const observer = new MutationObserver(records => {
      for (const record of records) {
        if (record.type === 'attributes') scan(record.target)
        else record.addedNodes.forEach(scan)
      }
    })
    root.addEventListener('load', settle, true)
    root.addEventListener('error', settle, true)
    observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'srcset', 'loading'] })
    scan(root)
    cleanups.set(root, () => {
      observer.disconnect()
      root.removeEventListener('load', settle, true)
      root.removeEventListener('error', settle, true)
    })
  },
  beforeUnmount(root) {
    cleanups.get(root)?.()
    cleanups.delete(root)
  },
  getSSRProps: () => ({}),
}

export default defineNuxtPlugin(nuxtApp => {
  nuxtApp.vueApp.directive('image-placeholder', directive)
})
