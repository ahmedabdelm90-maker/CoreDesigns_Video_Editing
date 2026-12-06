/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: 'rgb(var(--brand-primary) / <alpha-value>)', soft: 'rgb(var(--primary-soft) / <alpha-value>)', hover: 'rgb(var(--primary-hover) / <alpha-value>)' },
        secondary: 'rgb(var(--brand-secondary) / <alpha-value>)',
        accent: 'rgb(var(--brand-accent) / <alpha-value>)',
        sand: 'rgb(var(--brand-cream) / <alpha-value>)',
        cream: 'rgb(var(--brand-cream) / <alpha-value>)',
        dark: 'rgb(var(--surface-dark) / <alpha-value>)',
        bg: 'rgb(var(--bg) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        surface2: 'rgb(var(--surface2) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
        brand: 'rgb(var(--brand) / <alpha-value>)',
        success: { DEFAULT: 'rgb(var(--success) / <alpha-value>)', soft: 'rgb(var(--success-soft) / <alpha-value>)', ink: 'rgb(var(--success-ink) / <alpha-value>)' },
        warning: { DEFAULT: 'rgb(var(--warning) / <alpha-value>)', soft: 'rgb(var(--warning-soft) / <alpha-value>)', ink: 'rgb(var(--warning-ink) / <alpha-value>)' },
        danger: { DEFAULT: 'rgb(var(--error) / <alpha-value>)', soft: 'rgb(var(--error-soft) / <alpha-value>)', ink: 'rgb(var(--error-ink) / <alpha-value>)' },
        info: { DEFAULT: 'rgb(var(--info) / <alpha-value>)', soft: 'rgb(var(--info-soft) / <alpha-value>)', ink: 'rgb(var(--info-ink) / <alpha-value>)' },
      },
      fontFamily: {
        sans: ['Noto Kufi Arabic', 'sans-serif'],
        arabic: ['Noto Kufi Arabic', 'sans-serif'],
      },
      backgroundImage: {
        'gradient-primary': 'var(--gradient-primary)',
        'gradient-soft': 'var(--gradient-soft)',
        'gradient-dark': 'var(--gradient-dark)',
      },
      boxShadow: { card: 'var(--shadow-card)', sm: 'var(--shadow-sm)', md: 'var(--shadow-md)', lg: 'var(--shadow-lg)' },
      borderRadius: { card: '16px', btn: '10px' },
      width: { sidebar: '248px', 'sidebar-collapsed': '72px' },
      height: { header: '64px' },
      spacing: { sidebar: '248px', 'sidebar-collapsed': '72px' },
    },
  },
  plugins: [],
};
