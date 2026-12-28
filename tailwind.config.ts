import type { Config } from 'tailwindcss'
import defaultTheme from 'tailwindcss/defaultTheme'

// Tailwind's default rem values assume 16px; this project converts px at 24px.
// Share the same 4px unit with Less instead of mixing the two rem scales.
const spacing = Object.fromEntries(Object.keys(defaultTheme.spacing).map(key => [
  key, key === 'px' ? '1px' : `calc(var(--space-unit) * ${Number(key)})`,
]))

export default {
  content: ['./app/**/*.{vue,js,ts}', './server/**/*.{js,ts}', './nuxt.config.{js,ts}'],
  theme: {
    spacing,
    fontSize: {
      '2xs': ['var(--font-caption)', 'var(--line-height-ui)'],
      xs: ['var(--font-caption)', 'var(--line-height-ui)'],
      sm: ['var(--font-ui)', 'var(--line-height-ui)'],
      base: ['var(--font-body)', 'var(--line-height-body)'],
      body: ['var(--font-body)', 'var(--line-height-body)'],
      lg: ['var(--font-lead)', 'var(--line-height-body)'],
      xl: ['var(--font-card-title)', 'var(--line-height-heading)'],
      title: ['var(--font-card-title)', 'var(--line-height-heading)'],
      '2xl': ['var(--font-section-title)', 'var(--line-height-heading)'],
      '3xl': ['var(--font-page-title)', 'var(--line-height-heading)'],
      h1: ['var(--font-page-title)', 'var(--line-height-heading)'],
      '4xl': ['var(--font-display)', 'var(--line-height-heading)'],
    },
    extend: {
      colors: {
        primary: 'var(--primary-color)',
        'primary-hover': 'var(--primary-hover-color)',
        'primary-06': 'var(--primary-color-06)',
        'primary-03': 'var(--primary-color-03)',
        text: 'var(--text-color)',
        secondary: 'var(--secondary-color)',
        mute: 'var(--mute-color)',
        'mute-bg': 'var(--mute-bg-color)',
        card: 'var(--card-color)',
        header: 'var(--header-color)',
        bg: 'var(--bg-color)',
        active: 'var(--active-color)',
        border: 'var(--border-color)',
        tertiary: 'var(--tertiary-color)',
        'hover-shallow': 'var(--shallow-hover-bg-color)',
        'hover-deep': 'var(--deep-hover-bg-color)',
        'active-shallow': 'var(--shallow-active-bg-color)',
        'active-deep': 'var(--deep-active-bg-color)',
      },
      spacing: {
        header: '80px',
        page: 'var(--layout-page-padding)',
        gap: 'var(--space-2)',
      },
      borderRadius: {
        'card-sm': '6px',
        card: '8px',
        'card-lg': '12px',
        'card-xl': '16px',
      },
      maxWidth: {
        content: '1280px',
      },
    },
  },
  plugins: [],
} satisfies Config
