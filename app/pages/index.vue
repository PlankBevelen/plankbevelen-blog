<template>
  <div class="home-page">
    <div class="container">
      <section class="intro" aria-labelledby="intro-title">
        <NuxtLink class="identity" :to="localePath('/about')">
          <img src="/img/avatar.webp?v=20260822" width="32" height="32" alt="" loading="eager" decoding="async" />
          <span>plankbevelen</span>
        </NuxtLink>
        <h1 id="intro-title">{{ $t('home.intro.title') }}<br /><span>{{ $t('home.intro.subtitle') }}</span></h1>
        <p class="intro-description"><span>{{ $t('home.intro.description') }}</span> <span>{{ $t('home.intro.detail') }}</span></p>
        <div class="intro-actions">
          <a class="primary-link" href="#notes">{{ $t('home.intro.explore') }} <span aria-hidden="true">↓</span></a>
          <NuxtLink class="text-link" :to="localePath('/about')">{{ $t('home.intro.about') }} <span aria-hidden="true">↗</span></NuxtLink>
        </div>
      </section>

      <section id="notes" class="notes-section" aria-labelledby="notes-title">
        <div class="section-heading">
          <div><p class="section-eyebrow">{{ $t('home.notes.eyebrow') }}</p><h2 id="notes-title">{{ $t('home.notes.title') }}</h2></div>
          <NuxtLink class="text-link" :to="localePath('/article')">{{ $t('home.viewAll') }} <span aria-hidden="true">↗</span></NuxtLink>
        </div>
        <BaseSkeletonGate :loading="status === 'pending'" v-if="status === 'pending'" />
        <div v-else-if="error" class="empty-state" role="status">
          <p>{{ $t('home.loadError') }}</p>
          <button class="text-link" type="button" @click="refresh()">{{ $t('home.retry') }}</button>
        </div>
        <ul v-else-if="recentNotes.length" class="notes-list">
          <li v-for="article in recentNotes" :key="article.id">
            <NuxtLink class="note-link" :to="localePath('/article/' + article.id)">
              <div class="note-copy"><p class="note-category"><span v-if="article.pinned" class="note-pinned">{{ $t('pages.article.pinned') }}<span aria-hidden="true"> · </span></span>{{ article.category || $t('home.notes.eyebrow') }}</p><h3>{{ article.title }}</h3></div>
              <time v-if="article.createTime" :datetime="article.createTime">{{ noteDate(article.createTime) }}</time>
              <span class="note-arrow" aria-hidden="true">↗</span>
            </NuxtLink>
          </li>
        </ul>
        <p v-else class="empty-state">{{ $t('latest.empty') }}</p>
      </section>

      <section v-if="featuredProjects.length" class="projects-section" aria-labelledby="projects-title">
        <div class="section-heading">
          <div><p class="section-eyebrow">{{ $t('home.creations.eyebrow') }}</p><h2 id="projects-title">{{ $t('home.creations.title') }}</h2></div>
          <NuxtLink class="text-link" :to="localePath('/project')">{{ $t('home.viewAll') }} <span aria-hidden="true">↗</span></NuxtLink>
        </div>
        <ul class="project-grid">
          <li v-for="project in featuredProjects" :key="project.id">
            <NuxtLink class="project-link" :to="localePath('/project')">
              <div class="project-top"><span class="project-monogram" aria-hidden="true">{{ project.title.slice(0, 1) }}</span><span class="project-arrow" aria-hidden="true">↗</span></div>
              <h3>{{ project.title }}</h3>
              <p v-if="project.summary" class="project-summary">{{ project.summary }}</p>
              <p v-if="project.period || project.status" class="project-meta">{{ project.period || project.status }}</p>
            </NuxtLink>
          </li>
        </ul>
      </section>

      <section class="explore-section" aria-labelledby="explore-title">
        <div class="explore-copy"><p class="section-eyebrow">{{ $t('home.more.eyebrow') }}</p><h2 id="explore-title">{{ $t('home.more.title') }}</h2><p>{{ $t('home.more.description') }}</p></div>
        <div class="explore-links"><NuxtLink :to="localePath('/timeline')">{{ $t('home.more.timeline') }} <span aria-hidden="true">↗</span></NuxtLink><NuxtLink :to="localePath('/friends')">{{ $t('header.nav.friends') }} <span aria-hidden="true">↗</span></NuxtLink><a href="mailto:plankbevelen@gmail.com">{{ $t('home.more.contact') }} <span aria-hidden="true">↗</span></a></div>
      </section>

      <details class="assistant" @toggle="assistantOpen = ($event.target as HTMLDetailsElement).open">
        <summary><span><span class="assistant-symbol" aria-hidden="true">✳</span> {{ $t('home.assistant.title') }}</span><span class="assistant-prompt">{{ $t('home.assistant.prompt') }} <span class="assistant-plus" aria-hidden="true">+</span></span></summary>
        <div v-if="assistantOpen" class="assistant-content"><WidgetAgent /></div>
      </details>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAsyncData } from 'nuxt/app'
import homeService from '@/services/home'
import type { HomeDataResponse } from '@/types/response/home'
import { SITE_AUTHOR, usePageSeo, useSiteUrl } from '@/composables/useSeo'

const localePath = useLocalePath()
const { t, locale } = useI18n()
const siteUrl = useSiteUrl()
const assistantOpen = ref(false)
const emptyHome: HomeDataResponse = {
  latestArticles: [], pinnedArticles: [], featuredProjects: [], categories: [], tags: [], stats: null,
}
const { data, error, refresh, status } = await useAsyncData<HomeDataResponse>('home-data', () => homeService.getHomeData(), { default: () => ({ ...emptyHome }) })
const homeData = computed(() => data.value || emptyHome)
const featuredProjects = computed(() => [...(homeData.value.featuredProjects || [])].sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0)).slice(0, 4))
const recentNotes = computed(() => {
  const seen = new Set<string>()
  return [...homeData.value.pinnedArticles.slice(0, 2).map(article => ({ ...article, pinned: true })), ...homeData.value.latestArticles].filter(article => {
    if (seen.has(article.id)) return false
    seen.add(article.id)
    return true
  }).slice(0, 6)
})
function noteDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(locale.value === 'en' ? 'en-US' : 'zh-CN', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(date)
}
const siteLdJson = computed(() => JSON.stringify({
  '@context': 'https://schema.org', '@type': 'WebSite', name: t('site.name'), url: siteUrl,
  publisher: { '@type': 'Person', name: SITE_AUTHOR, alternateName: ['Plank', 'Bevelen'], url: siteUrl },
  potentialAction: { '@type': 'SearchAction', target: `${siteUrl}/article?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
}))
usePageSeo({ title: () => t('pages.home.title'), description: () => t('pages.home.meta.description'), keywords: () => t('pages.home.meta.keywords') })
useHead(() => ({ script: [{ key: 'home-ld', type: 'application/ld+json', innerHTML: siteLdJson.value }] }))
</script>

<style lang="less" scoped>
.home-page { padding-top: @header-height; }
.intro { padding: var(--layout-section-gap) 0; text-align: center; }
.identity { display: inline-flex; gap: var(--space-2); align-items: center; color: var(--secondary-color); font-size: var(--font-ui); text-decoration: none; }
.identity img { border-radius: 50%; object-fit: cover; width: 32px; height: 32px; }
.intro h1 { margin: var(--space-6) 0; font-size: var(--font-display); font-weight: 600; line-height: var(--line-height-heading); letter-spacing: -2px; text-wrap: balance; }
.intro h1 span { color: var(--secondary-color); }
.intro-description { font-size: var(--font-body); color: var(--secondary-color); line-height: var(--line-height-body); text-wrap: balance; }
.intro-actions { margin-top: var(--space-8); display: flex; justify-content: center; align-items: center; gap: var(--space-7); }
.primary-link { display: inline-flex; align-items: center; justify-content: center; gap: var(--space-4); min-height: 44px; padding: 0 var(--space-6); border-radius: 999px; background: var(--text-color); color: var(--bg-color); text-decoration: none; font-size: var(--font-ui); font-weight: 500; transition: opacity .2s; }
.primary-link:hover { opacity: .8; }
.text-link { display: inline-flex; align-items: center; gap: var(--space-2); color: var(--secondary-color); text-decoration: none; font-size: var(--font-ui); background: transparent; border: 0; cursor: pointer; line-height: 1.6; }
.text-link:hover { color: var(--text-color); }
.section-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-5); margin-bottom: var(--space-6); }
.section-eyebrow { margin: 0 0 var(--space-2); color: var(--mute-color); font-size: var(--font-caption); font-weight: 500; letter-spacing: .12em; }
.section-heading h2, .explore-copy h2 { font-size: var(--font-section-title); font-weight: 600; letter-spacing: -.6px; line-height: 1.3; }
.notes-section { scroll-margin-top: var(--space-28); }
.notes-list { border-top: 1px solid var(--border-color); }
.notes-list li { border-bottom: 1px solid var(--border-color); }
.note-link { display: flex; align-items: center; gap: var(--space-6); min-height: 112px; padding: var(--space-6) var(--space-1); color: var(--text-color); text-decoration: none; }
.note-copy { flex: 1; min-width: 0; }
.note-category { margin-bottom: var(--space-2); font-size: var(--font-caption); line-height: 1.5; color: var(--mute-color); }
.note-pinned { color: var(--secondary-color); }
.note-link h3 { font-size: var(--font-card-title); font-weight: 500; letter-spacing: -.3px; line-height: 1.55; transition: color .2s; overflow-wrap: anywhere; }
.note-link time { color: var(--mute-color); font-size: var(--font-caption); white-space: nowrap; }
.note-arrow { color: var(--mute-color); font-size: var(--font-card-title); transition: transform .2s, color .2s; }
.note-link:hover h3 { color: var(--primary-color); }
.note-link:hover .note-arrow { transform: translate(2px, -2px); color: var(--text-color); }
.projects-section { margin-top: var(--layout-section-gap); }
.project-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--layout-column-gap); }
.project-link { display: flex; flex-direction: column; min-height: 240px; padding: var(--card-padding); border-radius: 20px; background: var(--surface-color); color: var(--text-color); text-decoration: none; transition: background .2s; }
.project-link:hover { background: var(--deep-hover-bg-color); }
.project-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-6); }
.project-monogram { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 12px; font-size: var(--font-card-title); font-weight: 600; background: var(--bg-color); }
.project-arrow { color: var(--mute-color); font-size: var(--font-card-title); }
.project-link h3 { font-size: var(--font-card-title); font-weight: 600; line-height: 1.4; }
.project-summary { margin-top: var(--space-2); color: var(--secondary-color); font-size: var(--font-ui); line-height: 1.8; }
.project-meta { margin-top: auto; padding-top: var(--space-6); font-size: var(--font-caption); color: var(--mute-color); }
.explore-section { display: flex; align-items: center; justify-content: space-between; gap: var(--space-8); margin: var(--layout-section-gap) 0 var(--layout-page-padding); padding-top: var(--space-8); border-top: 1px solid var(--border-color); }
.explore-copy > p:last-child { margin-top: var(--space-4); color: var(--secondary-color); font-size: var(--font-ui); line-height: 1.8; }
.explore-links { display: flex; gap: var(--space-6); flex-wrap: wrap; }
.explore-links a { color: var(--secondary-color); text-decoration: none; font-size: var(--font-ui); white-space: nowrap; }
.explore-links a:hover { color: var(--text-color); }
.explore-links span { margin-left: var(--space-2); color: var(--mute-color); }
.assistant { border-top: 1px solid var(--border-color); margin-bottom: var(--space-16); }
.assistant summary { display: flex; justify-content: space-between; align-items: center; gap: var(--space-4); padding: var(--space-6) 0; list-style: none; cursor: pointer; font-size: var(--font-ui); color: var(--secondary-color); }
.assistant summary::-webkit-details-marker { display: none; }
.assistant-symbol { margin-right: var(--space-2); font-size: var(--font-lead); }
.assistant-prompt { font-size: var(--font-caption); color: var(--mute-color); }
.assistant-plus { display: inline-block; margin-left: var(--space-4); font-size: var(--font-lead); transition: transform .2s; }
.assistant[open] .assistant-plus { transform: rotate(45deg); }
.assistant-content { padding-bottom: var(--space-6); }
.empty-state { padding: var(--space-10) 0; color: var(--mute-color); font-size: var(--font-ui); line-height: 1.8; border-top: 1px solid var(--border-color); }
.empty-state .text-link { margin-top: var(--space-3); text-decoration: underline; }
@media (max-width: 768px) {
  .intro h1 { letter-spacing: -1px; }
  .intro-description { font-size: var(--font-body); max-width: 300px; margin-inline: auto; }
  .intro-description span { display: block; }
  .intro-actions { margin-top: var(--space-7); gap: var(--space-6); }
  .note-link { flex-wrap: wrap; gap: var(--space-2) var(--space-4); padding: var(--space-6) 0; }
  .note-copy { flex-basis: calc(100% - 40px); }
  .note-arrow { order: 1; }
  .note-link time { order: 2; flex-basis: 100%; font-size: var(--font-caption); }
  .project-grid { grid-template-columns: 1fr; }
  .project-link { min-height: 220px; }
  .explore-section { flex-direction: column; align-items: flex-start; gap: var(--space-6); }
  .assistant-prompt { font-size: 0; }
  .assistant-plus { font-size: var(--font-card-title); }
  .assistant { margin-bottom: var(--space-10); }
}
</style>
