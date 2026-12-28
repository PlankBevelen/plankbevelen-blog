export default defineNuxtPlugin((nuxtApp) => {
  let lastPath = ''
  const recordVisit = () => {
    const path = window.location.pathname + window.location.search
    if (path === lastPath) return
    lastPath = path
    if (/^\/(?:en\/)?admin(?:\/|$)/.test(path.split('?')[0]!)) return

    const body = JSON.stringify({ path })
    if (navigator.sendBeacon?.('/api/visit', new Blob([body], { type: 'application/json' }))) return

    void fetch('/api/visit', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {})
  }

  nuxtApp.hook('app:mounted', recordVisit)
  nuxtApp.hook('page:finish', recordVisit)
})
