<template>
  <div class="home-page">
    <div class="container">
      <section class="intro" aria-labelledby="intro-title">
        <NuxtLink class="identity" :to="localePath('/about')">
          <img src="/img/avatar.webp?v=20260822" width="32" height="32" alt="" />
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
        <div v-if="error" class="empty-state" role="status">
          <p>{{ $t('home.loadError') }}</p>
          <button class="text-link" type="button" :disabled="status === 'pending'" @click="refresh()">{{ $t('home.retry') }}</button>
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
.intro { padding: 80px 0 100px; text-align: center; }
.identity { display: inline-flex; gap: 10px; align-items: center; color: var(--secondary-color); font-size: 13px; text-decoration: none; }
.identity img { border-radius: 50%; object-fit: cover; width: 32px; height: 32px; }
.intro h1 { margin: 28px 0 24px; font-size: clamp(40px, 5.1vw, 64px); font-weight: 600; line-height: 1.26; letter-spacing: -2px; text-wrap: balance; }
.intro h1 span { color: var(--secondary-color); }
.intro-description { font-size: 16px; color: var(--secondary-color); line-height: 1.9; text-wrap: balance; }
.intro-actions { margin-top: 32px; display: flex; justify-content: center; align-items: center; gap: 28px; }
.primary-link { display: inline-flex; align-items: center; justify-content: center; gap: 18px; min-height: 44px; padding: 0 24px; border-radius: 999px; background: var(--text-color); color: var(--bg-color); text-decoration: none; font-size: 13px; font-weight: 500; transition: opacity .2s; }
.primary-link:hover { opacity: .8; }
.text-link { display: inline-flex; align-items: center; gap: 8px; color: var(--secondary-color); text-decoration: none; font-size: 13px; background: transparent; border: 0; cursor: pointer; line-height: 1.6; }
.text-link:hover { color: var(--text-color); }
.section-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; margin-bottom: 24px; }
.section-eyebrow { margin: 0 0 10px; color: var(--mute-color); font-size: 11px; font-weight: 500; letter-spacing: .12em; }
.section-heading h2, .explore-copy h2 { font-size: 26px; font-weight: 600; letter-spacing: -.6px; line-height: 1.3; }
.notes-section { scroll-margin-top: 110px; }
.notes-list { border-top: 1px solid var(--border-color); }
.notes-list li { border-bottom: 1px solid var(--border-color); }
.note-link { display: flex; align-items: center; gap: 24px; min-height: 112px; padding: 24px 4px; color: var(--text-color); text-decoration: none; }
.note-copy { flex: 1; min-width: 0; }
.note-category { margin-bottom: 9px; font-size: 11px; line-height: 1.5; color: var(--mute-color); }
.note-pinned { color: var(--secondary-color); }
.note-link h3 { font-size: 19px; font-weight: 500; letter-spacing: -.3px; line-height: 1.55; transition: color .2s; overflow-wrap: anywhere; }
.note-link time { color: var(--mute-color); font-size: 12px; white-space: nowrap; }
.note-arrow { color: var(--mute-color); font-size: 20px; transition: transform .2s, color .2s; }
.note-link:hover h3 { color: var(--primary-color); }
.note-link:hover .note-arrow { transform: translate(2px, -2px); color: var(--text-color); }
.projects-section { margin-top: 80px; }
.project-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
.project-link { display: flex; flex-direction: column; min-height: 240px; padding: 32px; border-radius: 20px; background: var(--surface-color); color: var(--text-color); text-decoration: none; transition: background .2s; }
.project-link:hover { background: var(--deep-hover-bg-color); }
.project-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; }
.project-monogram { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 12px; font-size: 21px; font-weight: 600; background: var(--bg-color); }
.project-arrow { color: var(--mute-color); font-size: 20px; }
.project-link h3 { font-size: 20px; font-weight: 600; line-height: 1.4; }
.project-summary { margin-top: 10px; color: var(--secondary-color); font-size: 14px; line-height: 1.8; }
.project-meta { margin-top: auto; padding-top: 24px; font-size: 11px; color: var(--mute-color); }
.explore-section { display: flex; align-items: center; justify-content: space-between; gap: 40px; margin: 80px 0 48px; padding-top: 40px; border-top: 1px solid var(--border-color); }
.explore-copy > p:last-child { margin-top: 14px; color: var(--secondary-color); font-size: 14px; line-height: 1.8; }
.explore-links { display: flex; gap: 24px; flex-wrap: wrap; }
.explore-links a { color: var(--secondary-color); text-decoration: none; font-size: 13px; white-space: nowrap; }
.explore-links a:hover { color: var(--text-color); }
.explore-links span { margin-left: 6px; color: var(--mute-color); }
.assistant { border-top: 1px solid var(--border-color); margin-bottom: 64px; }
.assistant summary { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 24px 0; list-style: none; cursor: pointer; font-size: 13px; color: var(--secondary-color); }
.assistant summary::-webkit-details-marker { display: none; }
.assistant-symbol { margin-right: 6px; font-size: 17px; }
.assistant-prompt { font-size: 12px; color: var(--mute-color); }
.assistant-plus { display: inline-block; margin-left: 18px; font-size: 18px; transition: transform .2s; }
.assistant[open] .assistant-plus { transform: rotate(45deg); }
.assistant-content { padding-bottom: 24px; }
.empty-state { padding: 40px 0; color: var(--mute-color); font-size: 14px; line-height: 1.8; border-top: 1px solid var(--border-color); }
.empty-state .text-link { margin-top: 12px; text-decoration: underline; }
@media (max-width: 768px) {
  .intro { padding: 52px 0 64px; }
  .intro h1 { font-size: clamp(36px, 8vw, 48px); letter-spacing: -1px; margin-top: 24px; }
  .intro-description { font-size: 15px; max-width: 300px; margin-inline: auto; }
  .intro-description span { display: block; }
  .intro-actions { margin-top: 28px; gap: 24px; }
  .section-heading h2, .explore-copy h2 { font-size: 23px; }
  .note-link { flex-wrap: wrap; gap: 10px 16px; padding: 22px 0; }
  .note-copy { flex-basis: calc(100% - 40px); }
  .note-link h3 { font-size: 18px; }
  .note-arrow { order: 1; }
  .note-link time { order: 2; flex-basis: 100%; font-size: 11px; }
  .projects-section { margin-top: 56px; }
  .project-grid { grid-template-columns: 1fr; gap: 16px; }
  .project-link { min-height: 220px; padding: 28px; }
  .explore-section { flex-direction: column; align-items: flex-start; gap: 24px; margin-top: 56px; }
  .assistant-prompt { font-size: 0; }
  .assistant-plus { font-size: 20px; }
  .assistant { margin-bottom: 40px; }
}
</style>
