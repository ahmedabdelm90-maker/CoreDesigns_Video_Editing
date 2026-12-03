/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: '#451851', soft: 'rgb(var(--primary-soft) / <alpha-value>)' },
        secondary: '#743F53',
        accent: '#AE6B61',
        sand: '#EFE0CB',
        bg: 'rgb(var(--bg) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        surface2: 'rgb(var(--surface2) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
        brand: 'rgb(var(--brand) / <alpha-value>)',
        success: '#15803D',
        warning: '#B45309',
        danger: '#B91C1C',
        info: '#1D4ED8',
      },
      fontFamily: {
        sans: ['Inter', 'IBM Plex Sans Arabic', 'system-ui', 'sans-serif'],
        arabic: ['IBM Plex Sans Arabic', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: { card: '12px', btn: '8px' },
      width: { sidebar: '248px', 'sidebar-collapsed': '72px' },
      height: { header: '64px' },
      spacing: { sidebar: '248px', 'sidebar-collapsed': '72px' },
    },
  },
  plugins: [],
};
