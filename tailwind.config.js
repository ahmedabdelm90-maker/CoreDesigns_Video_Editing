// Every colour reads a CSS variable from src/styles/index.css (single source of truth).
const c = (v) => `color-mix(in srgb, var(--${v}) calc(<alpha-value> * 100%), transparent)`;
const tone = (n) => ({ DEFAULT: c(n), soft: c(`${n}-soft`), ink: c(`${n}-ink`) });

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: c('brand-primary'), soft: c('brand-soft'), hover: c('primary-hover') },
        secondary: c('brand-secondary'),
        accent: c('brand-accent'),
        sand: c('brand-cream'),
        cream: c('brand-cream'),
        dark: c('surface-dark'),
        bg: c('background'),
        surface: c('surface'),
        surface2: c('surface-muted'),
        ink: c('text-primary'),
        muted: c('text-secondary'),
        line: c('border'),
        brand: c('brand-text'),
        success: tone('success'),
        warning: tone('warning'),
        danger: tone('danger'),
        info: tone('info'),
      },
      fontFamily: {
        sans: ['Noto Kufi Arabic', 'sans-serif'],
        arabic: ['Noto Kufi Arabic', 'sans-serif'],
      },
      backgroundImage: {
        'gradient-primary': 'var(--gradient-brand)',
        'gradient-soft': 'var(--gradient-warm)',
        'gradient-dark': 'var(--gradient-dark)',
      },
      boxShadow: { card: 'var(--shadow-card)', sm: 'var(--shadow-sm)', md: 'var(--shadow-md)', lg: 'var(--shadow-lg)' },
      borderRadius: { card: 'var(--radius-lg)', btn: 'var(--radius-md)', 'tk-sm': 'var(--radius-sm)', 'tk-xl': 'var(--radius-xl)' },
      transitionDuration: { fast: 'var(--transition-fast)', normal: 'var(--transition-normal)' },
      width: { sidebar: 'var(--sidebar-width)', 'sidebar-collapsed': 'var(--sidebar-collapsed)' },
      height: { header: 'var(--header-height)' },
      spacing: { sidebar: 'var(--sidebar-width)', 'sidebar-collapsed': 'var(--sidebar-collapsed)', 'tk-1': 'var(--space-1)', 'tk-2': 'var(--space-2)', 'tk-3': 'var(--space-3)', 'tk-4': 'var(--space-4)', 'tk-6': 'var(--space-6)', 'tk-8': 'var(--space-8)', 'tk-12': 'var(--space-12)' },
    },
  },
  plugins: [],
};
